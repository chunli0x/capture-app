import { test, expect, type Page } from '@playwright/test'
import { PublicKey, Transaction, SystemProgram } from '@solana/web3.js'
import bs58 from 'bs58'

const address = new PublicKey(new Uint8Array(32).fill(1)).toBase58()
const signature = bs58.encode(new Uint8Array(64).fill(1))
const stats = { calibrated: true, calibration_progress: { completed: 0, required: 10, correct: 0 }, agreement_rate: .9, judged_count: 25, level: 2, level_name: 'Veteran', rate_multiplier: 1.25, base_usdc: 20000, flat_usdc: 5000, earned_usdc: 55000, settled_usdc: 30000, staked_usdc: 1000000, warnings: 0 }
const profile = { wallet: address, over_18: true, bonded: true, usdc_funded: true, faucet_mints: 1, faucet_max: 5, bond_test_usdc_units: 1000000, ...stats }
const pair = { kind: 'judgment', pair_id: 'pair-one', task_type: 'preference', media_type: 'image', output_a_url: '/seed/natural-0.png', output_b_url: '/seed/degraded-0.png', rubric: 'Compare image clarity.', calibrated: true, calibration_remaining: 0 }
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV1sAAAAASUVORK5CYII=', 'base64')
async function account(page: Page, pending?: object) {
  await page.addInitScript(({ address, pending }) => {
    localStorage.setItem('capture.seen', 'true')
    sessionStorage.setItem('capture.session', JSON.stringify({ token: 'browser-test-token', wallet: address }))
    if (pending) localStorage.setItem(`capture.pending.${address}`, JSON.stringify(pending))
  }, { address, pending })
}
async function routes(page: Page, me = profile, task: object = pair) {
  await page.route('**/me', route => route.fulfill({ json: me }))
  await page.route('**/judge/stats', route => route.fulfill({ json: stats }))
  await page.route('**/judge/next', route => route.fulfill({ json: task }))
  await page.route('**/seed/*.png', route => route.fulfill({ contentType: 'image/png', body: image }))
}
async function phantom(page: Page, reject = false) {
  await page.addInitScript(({ signature, reject }) => {
    const listeners: Record<string, ((...args: unknown[]) => void)[]> = {}
    const provider = {
      isPhantom: true, isConnected: false, publicKey: { toBytes: () => new Uint8Array(32).fill(1) },
      on(name: string, listener: (...args: unknown[]) => void) { (listeners[name] ||= []).push(listener); return this },
      off(name: string, listener: (...args: unknown[]) => void) { listeners[name] = (listeners[name] || []).filter(item => item !== listener); return this },
      removeListener(name: string, listener: (...args: unknown[]) => void) { return this.off(name, listener) },
      async connect() { this.isConnected = true; (listeners.connect || []).forEach(fn => fn()) },
      async disconnect() { this.isConnected = false; (listeners.disconnect || []).forEach(fn => fn()) },
      async signMessage(message: Uint8Array) { (window as any).signedMessage = new TextDecoder().decode(message); if (reject) throw new Error('User rejected request'); return { signature: new Uint8Array(64).fill(1) } },
      async signAndSendTransaction(transaction: any) { (window as any).sentInstructions = transaction.instructions.length; return { signature } },
    }
    ;(window as any).phantom = { solana: provider }
    ;(window as any).solana = provider
    ;(window as any).isPhantomInstalled = true
  }, { signature, reject })
}

test('onboarding persists and mobile layout fits', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'HOW IT WORKS.' })).toBeVisible()
  await expect(page.getByText('DEVNET · TEST USDC', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Get started' }).first().click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'SIGN IN.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in with wallet' })).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Install Phantom' })).toBeVisible()
})

test('challenge is signed exactly, age attested, faucet and wallet deposit confirmed with 503 retry', async ({ page }) => {
  await phantom(page)
  await page.addInitScript(() => localStorage.setItem('capture.seen', 'true'))
  let me = { ...profile, bonded: false, usdc_funded: false, faucet_mints: 0 }
  let confirms = 0
  const tx = new Transaction({ feePayer: new PublicKey(address), recentBlockhash: new PublicKey(new Uint8Array(32).fill(2)).toBase58() }).add(SystemProgram.transfer({ fromPubkey: new PublicKey(address), toPubkey: new PublicKey(new Uint8Array(32).fill(3)), lamports: 1 }))
  await routes(page)
  await page.route('**/me', route => route.fulfill({ json: me }))
  await page.route('**/auth/challenge', route => { expect(route.request().postDataJSON()).toEqual({ wallet: address }); return route.fulfill({ json: { challenge_id: 'challenge', message: 'Exact challenge\nNetwork: devnet', expires: 9999999999 } }) })
  await page.route('**/auth/verify', route => { expect(route.request().postDataJSON()).toEqual({ challenge_id: 'challenge', signature, over_18: true }); return route.fulfill({ json: { token: 'browser-test-token' } }) })
  await page.route('**/bond/faucet', route => { me = { ...me, usdc_funded: true, faucet_mints: 1 }; return route.fulfill({ json: { funded: true, already: false, mints: 1, max: 5 } }) })
  await page.route('**/bond/deposit', route => route.fulfill({ json: { id: 'deposit-one', transaction_base64: tx.serialize({ requireAllSignatures: false }).toString('base64'), last_valid_block_height: 100, confirmed: false, signature: null } }))
  await page.route('**/transactions/deposit-one/confirm', route => {
    confirms++; expect(route.request().postDataJSON()).toEqual({ signature })
    if (confirms < 3) return route.fulfill({ status: 503, json: { detail: 'Pending' } })
    me = { ...me, bonded: true }; return route.fulfill({ json: { confirmed: true } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Connect Phantom' }).click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Sign in with wallet' }).click()
  await expect(page.getByRole('heading', { name: 'STAKE TO JUDGE.' })).toBeVisible()
  expect(await page.evaluate(() => (window as any).signedMessage)).toBe('Exact challenge\nNetwork: devnet')
  await page.getByRole('button', { name: 'Get test USDC (0/5)', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Get test USDC (1/5)', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Deposit bond', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Back to judging' })).toBeVisible({ timeout: 12000 })
  expect(confirms).toBe(3)
  expect(await page.evaluate(() => (window as any).sentInstructions)).toBe(1)
  expect(await page.evaluate(address => localStorage.getItem(`capture.pending.${address}`), address)).toBeNull()
})

test('wallet rejection is recoverable', async ({ page }) => {
  await phantom(page, true)
  await page.addInitScript(() => localStorage.setItem('capture.seen', 'true'))
  await page.route('**/auth/challenge', route => route.fulfill({ json: { challenge_id: 'one', message: 'Sign in', expires: 9999999999 } }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Connect Phantom' }).click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Sign in with wallet' }).click()
  await expect(page.getByRole('alert')).toContainText('cancelled')
  await expect(page.getByRole('button', { name: 'Sign in with wallet' })).toBeEnabled()
})

test('preference renders seed images, submits once and supports kind none', async ({ page }) => {
  await account(page); await routes(page)
  let submissions = 0
  await page.route('**/judge/pair-one', async route => {
    submissions++; expect(route.request().postDataJSON()).toEqual({ choice: 'a', rating: null })
    expect(route.request().headers().authorization).toBe('Bearer browser-test-token')
    await page.route('**/judge/next', next => next.fulfill({ json: { kind: 'none', calibrated: true } }))
    return route.fulfill({ json: { status: 'submitted' } })
  })
  await page.goto('/')
  await expect(page.locator('figure img')).toHaveCount(2)
  await expect(page.locator('figure img').first()).toHaveAttribute('src', '/seed/natural-0.png')
  await page.getByRole('button', { name: 'A', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'No pairs to judge right now' })).toBeVisible()
  expect(submissions).toBe(1)
})

test('failed image blocks all votes', async ({ page }) => {
  await account(page); await routes(page)
  await page.route('**/seed/degraded-0.png', route => route.fulfill({ status: 404 }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Voting is disabled')
  for (const name of ['A', 'B', "Can't tell"]) await expect(page.getByRole('button', { name, exact: true })).toBeDisabled()
})

test('rating uses one image and exact numeric payload; neutral answer is available', async ({ page }) => {
  await account(page); await routes(page, profile, { ...pair, task_type: 'rating', output_a_url: null })
  await page.route('**/judge/pair-one', route => { expect(route.request().postDataJSON()).toEqual({ choice: null, rating: 4 }); return route.fulfill({ json: { status: 'submitted' } }) })
  await page.goto('/')
  await expect(page.locator('figure img')).toHaveCount(1)
  await expect(page.getByRole('button', { name: "Can't tell", exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Rate 4', exact: true }).click()
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByText('Judgment submitted. Waiting for consensus.')).toBeVisible()
})

test('lost deposit signature recovers via reconcile', async ({ page }) => {
  await account(page, { wallet: address, id: 'lost' }); await routes(page, { ...profile, bonded: false })
  await page.route('**/transactions/lost/reconcile', async route => {
    expect(route.request().method()).toBe('POST')
    await page.route('**/me', request => request.fulfill({ json: profile }))
    return route.fulfill({ json: { confirmed: true } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Recover deposit status' }).click()
  await expect(page.getByRole('button', { name: 'Back to judging' })).toBeVisible()
})

test('balances keep fractional USDC, ladder and live calibration multiplier', async ({ page }) => {
  await account(page); await routes(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Balances', exact: true }).click()
  await expect(page.locator('.balance-grid')).toContainText('0.055')
  await expect(page.locator('.balance-grid')).toContainText('0.025')
  await expect(page.locator('.track li')).toHaveCount(5)
  await expect(page.locator('.track [aria-current=step]')).toContainText('Veteran')
  await page.getByRole('button', { name: 'Calibrate', exact: true }).click()
  await expect(page.locator('.pay-number').first()).toContainText('0.0250')
  await expect(page.getByRole('heading', { name: 'VIDEO / FRAME SEQUENCE' })).toBeVisible()
})

test('expired API session returns to sign in', async ({ page }) => {
  await account(page); await routes(page)
  await page.route('**/me', route => route.fulfill({ status: 401, json: {} }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'SIGN IN.' })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('expired')
})

test('neutral judgment sends cant_tell without rating', async ({ page }) => {
  await account(page); await routes(page, profile, { ...pair, task_type: 'rating' })
  await page.route('**/judge/pair-one', route => { expect(route.request().postDataJSON()).toEqual({ choice: 'cant_tell', rating: null }); return route.fulfill({ json: { status: 'rerouted' } }) })
  await page.goto('/')
  await page.getByRole('button', { name: "Can't tell", exact: true }).click()
  await expect(page.getByText('Judgment recorded. The pair has been rerouted.')).toBeVisible()
})

test('uncertain submission retries original answer and 409 advances', async ({ page }) => {
  await account(page); await routes(page)
  let calls = 0
  await page.route('**/judge/pair-one', async route => {
    calls++; expect(route.request().postDataJSON()).toEqual({ choice: 'b', rating: null })
    if (calls === 1) return route.fulfill({ status: 503, json: {} })
    await page.route('**/judge/next', next => next.fulfill({ status: 404, json: {} }))
    return route.fulfill({ status: 409, json: {} })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'B', exact: true }).click()
  await expect(page.getByRole('button', { name: 'A', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Retry submission' }).click()
  await expect(page.getByRole('heading', { name: 'No pairs to judge right now' })).toBeVisible()
  expect(calls).toBe(2)
})

test('mobile V2 screens use changing API rates, retain neutral choices, and fit narrow viewports', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await account(page); await routes(page)
  let live = { ...stats, base_usdc: 32000, flat_usdc: 7500, rate_multiplier: 1.5, level: 3, level_name: 'Expert', earned_usdc: 5000, settled_usdc: 0, warnings: 2 }
  await page.route('**/judge/stats', route => route.fulfill({ json: live }))
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'A', exact: true })).toBeEnabled()
  await expect(page.locator('.pay-line')).toContainText('base $0.032 × 1.50 = $0.0480')
  await expect(page.locator('.pay-line')).toContainText('$0.0075 flat')
  await expect(page.getByText('Unsure? Choose this.', { exact: true })).toBeVisible()
  const choiceStyles = await page.locator('.choice-buttons button').evaluateAll(buttons => buttons.map(button => {
    const style = getComputedStyle(button)
    return [style.width, style.height, style.backgroundColor, style.border, button.getAttribute('aria-pressed')]
  }))
  expect(choiceStyles[0]).toEqual(choiceStyles[1])
  const imageStyles = await page.locator('figure img').evaluateAll(images => images.map(image => {
    const style = getComputedStyle(image)
    return [style.width, style.height, style.filter, style.objectFit, style.border]
  }))
  expect(imageStyles[0]).toEqual(imageStyles[1])
  expect(imageStyles[0][2]).toBe('none')
  await page.screenshot({ path: '/tmp/capture-v2-judge.png', fullPage: true })
  await page.getByRole('button', { name: 'Calibrate', exact: true }).click()
  await expect(page.locator('.pay-number').first()).toContainText('$0.0480')
  await expect(page.locator('.examples')).toContainText('Pays $0.0075 and reroutes the pair.')
  await expect(page.locator('.standing-card')).toContainText('0.005 USDC')
  await expect(page.locator('.standing-card')).toContainText('Expert')
  expect(await page.locator('main>.card>.section-label').allTextContents()).toEqual(['HOW TO JUDGE', 'WHAT YOU EARN', 'YOUR STANDING'])
  await page.screenshot({ path: '/tmp/capture-v2-calibrate.png', fullPage: true })
  live = { ...live, base_usdc: 40000, flat_usdc: 5000 }
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(page.locator('.pay-number').first()).toContainText('$0.0600')
  await expect(page.locator('.examples')).toContainText('Pays $0.005 and reroutes the pair.')
  await page.getByRole('button', { name: 'Balances', exact: true }).click()
  await expect(page.locator('.balance-grid dd').first()).toHaveText('0.005 USDC')
  await expect(page.locator('.track [aria-current=step]')).toContainText('Expert')
  await expect(page.locator('.you-badge')).toHaveCount(1)
  await page.screenshot({ path: '/tmp/capture-v2-balances.png', fullPage: true })
  for (const width of [320, 390, 800, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const screen of ['Balances', 'Calibrate', 'Back to judging']) {
      await page.getByRole('button', { name: screen, exact: true }).click()
      await expect(page.getByRole('button', { name: 'Calibrate', exact: true })).toBeEnabled()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  }
})
