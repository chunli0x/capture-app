import { useCallback, useEffect, useRef, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { WalletReadyState, type WalletName } from '@solana/wallet-adapter-base'
import { Transaction } from '@solana/web3.js'
import bs58 from 'bs58'
import { api, ApiError, confirmPending, money, readStored, writeStored, type Pair, type Pending, type Prepared, type Profile, type Session, type Stats } from './api'
import { Balances, Card, Examples, Guidance, Heading, JudgeStats, Ladder, PairView, PayCard, Standing } from './components'
import { Icon } from './icons'

type Page = 'judge' | 'stake' | 'balances' | 'calibrate'
const pendingKey = (wallet: string) => `capture.pending.${wallet}`
function WalletPicker({ busy, run }: { busy: boolean; run: (task: () => Promise<void>) => Promise<void> }) {
  const { wallets, wallet, select, connect, connected, publicKey, disconnect, connecting } = useWallet()
  const [requested, setRequested] = useState<WalletName | null>(null)
  useEffect(() => {
    if (requested && wallet?.adapter.name === requested) {
      setRequested(null)
      void run(async () => { await connect() })
    }
  }, [requested, wallet, connect, run])
  return <div className="wallet-picker">{connected ? <><p className="connected">✓ Wallet connected</p><code>{publicKey?.toBase58()}</code><button className="secondary full" disabled={busy} onClick={() => void run(disconnect)}>Disconnect wallet</button></> : <>
    <p className="small">I connect Phantom or Solflare on Solana devnet.</p>
    {wallets.filter(item => ['Phantom', 'Solflare'].includes(item.adapter.name)).map(item => {
      const installed = item.readyState === WalletReadyState.Installed || item.readyState === WalletReadyState.Loadable
      return <div className="wallet-option" key={item.adapter.name}><button className="secondary" disabled={busy || connecting || !installed} onClick={() => { select(item.adapter.name); setRequested(item.adapter.name) }}><img src={item.adapter.icon} alt="" />Connect {item.adapter.name}</button>
        {!installed && <a href={item.adapter.name === 'Phantom' ? 'https://phantom.com/download' : 'https://solflare.com/download'} target="_blank" rel="noreferrer">Install {item.adapter.name} ↗</a>}
      </div>
    })}<p className="small">If my wallet is not installed, I can install it and reload this page, or open this page in my wallet's browser.</p>
  </>}</div>
}
export default function App({ walletError, clearWalletError }: { walletError: string; clearWalletError: () => void }) {
  const wallet = useWallet()
  const { connection } = useConnection()
  const [seen, setSeen] = useState(() => !!readStored<boolean>('capture.seen'))
  const [session, setSession] = useState<Session | null>(() => readStored<Session>('capture.session', true))
  const sessionRef = useRef(session); sessionRef.current = session
  const [profile, setProfile] = useState<Profile | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [page, setPage] = useState<Page>('judge')
  const [pair, setPair] = useState<Pair | null>(null)
  const [pairVersion, setPairVersion] = useState(0)
  const [pending, setPending] = useState<Pending | null>(null)
  const [over18, setOver18] = useState(false)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [submitRetry, setSubmitRetry] = useState<{ pairId: string; choice: string | null; rating: number | null } | null>(null)

  const clearSession = useCallback(() => {
    sessionRef.current = null
    setSession(null); setProfile(null); setStats(null); setPair(null); setLoaded(false); setPending(null); setSubmitRetry(null)
    writeStored('capture.session', null, true)
  }, [])
  const run = useCallback(async (task: () => Promise<void>) => {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); setError(''); setNotice(''); clearWalletError()
    try { await task() } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) clearSession()
        setError(err.message)
      } else {
        const message = err instanceof Error ? `${err.name} ${err.message}` : ''
        setError(/reject|cancel|declin/i.test(message) ? 'I cancelled the wallet request. I can try again when ready.' : 'The action could not be completed. I can check my wallet and connection, then retry. If a deposit was sent, I can recover its status below.')
      }
    } finally { busyRef.current = false; setBusy(false); setConfirmation('') }
  }, [clearSession, clearWalletError])
  const refresh = useCallback(async (auth: Session) => {
    const [me, standing] = await Promise.all([api<Profile>('/me', auth.token), api<Stats>('/judge/stats', auth.token)])
    if (sessionRef.current?.token !== auth.token) return
    setProfile(me); setStats(standing); setLoaded(true)
    if (me.bonded) { writeStored(pendingKey(auth.wallet), null); setPending(null) }
    else setPending(readStored<Pending>(pendingKey(auth.wallet)))
    return me
  }, [])
  const next = useCallback(async (auth: Session) => {
    setPair(null)
    try {
      const task = await api<Pair>('/judge/next', auth.token)
      if (sessionRef.current?.token === auth.token) { setPair(task.kind === 'none' ? null : task); setPairVersion(version => version + 1) }
    } catch (err) { if (!(err instanceof ApiError) || err.status !== 404) throw err }
  }, [])
  useEffect(() => {
    if (!session) return
    void run(async () => {
      const me = await refresh(session)
      if (me) { setPage(me.bonded ? 'judge' : 'stake'); if (me.bonded) await next(session) }
    })
    // Authentication changes start one initial load; refresh controls subsequent loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token])
  useEffect(() => {
    if (session && wallet.publicKey && wallet.publicKey.toBase58() !== session.wallet) {
      clearSession(); setError('My connected wallet changed. I need to sign in with this wallet.')
    }
  }, [wallet.publicKey, session, clearSession])
  const navigate = (target: Page) => {
    setPage(target); setError(''); setNotice('')
    if (session) void run(async () => { const me = await refresh(session); if (target === 'judge' && me?.bonded && !pair && !submitRetry) await next(session) })
  }
  const signIn = async () => {
    if (!wallet.publicKey || !wallet.signMessage || !over18) return
    const address = wallet.publicKey.toBase58()
    const challenge = await api<{ challenge_id: string; message: string; expires: number }>('/auth/challenge', undefined, { wallet: address })
    const signature = bs58.encode(await wallet.signMessage(new TextEncoder().encode(challenge.message)))
    const result = await api<{ token: string }>('/auth/verify', undefined, { challenge_id: challenge.challenge_id, signature, over_18: over18 })
    const auth = { token: result.token, wallet: address }
    writeStored('capture.session', auth, true); setSession(auth)
  }
  const storePending = (value: Pending | null) => {
    if (!session) return
    writeStored(pendingKey(session.wallet), value); setPending(value)
  }
  const completeDeposit = async (transaction: Pending) => {
    if (!session) return
    await confirmPending(transaction, session.token, attempt => setConfirmation(`Confirming deposit (${attempt}/10)…`))
    if (sessionRef.current?.token !== session.token) return
    storePending(null); await refresh(session); setNotice('Bond deposited. I can judge now.')
  }
  const deposit = async () => {
    if (!session || !wallet.publicKey || wallet.publicKey.toBase58() !== session.wallet) return
    if (pending) { await completeDeposit(pending); return }
    const prepared = await api<Prepared>('/bond/deposit', session.token, {})
    if (prepared.confirmed) { await refresh(session); return }
    const transaction: Pending = { id: prepared.id, wallet: session.wallet }
    storePending(transaction)
    const decoded = Transaction.from(Uint8Array.from(atob(prepared.transaction_base64), char => char.charCodeAt(0)))
    setConfirmation('I approve the bond deposit in my wallet…')
    try {
      transaction.signature = await wallet.sendTransaction(decoded, connection, { preflightCommitment: 'confirmed' })
    } catch (err) {
      if (err instanceof Error && /reject|cancel|declin/i.test(err.message)) storePending(null)
      throw err
    }
    if (sessionRef.current?.token !== session.token) return
    storePending({ ...transaction }); await completeDeposit(transaction)
  }
  const vote = async (choice: string | null, rating: number | null) => {
    if (!session || !pair) return
    const answer = submitRetry || { pairId: pair.pair_id, choice, rating }
    setSubmitRetry(answer)
    try {
      const result = await api<{ status: string }>(`/judge/${encodeURIComponent(answer.pairId)}`, session.token, { choice: answer.choice, rating: answer.rating })
      setSubmitRetry(null)
      setNotice(result.status === 'resolved' ? 'Consensus resolved. My balance reflects recorded earnings.' : result.status === 'rerouted' ? 'Judgment recorded. The pair has been rerouted.' : 'Judgment submitted. Waiting for consensus.')
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) { setSubmitRetry(null); setNotice('This judgment is already recorded. Loading the next task.') }
      else { if (err instanceof ApiError && err.status < 500) setSubmitRetry(null); throw err }
    }
    setPair(null); await refresh(session); await next(session)
  }
  const reload = () => void run(async () => { if (session) { const me = await refresh(session); if (page === 'judge' && me?.bonded) await next(session) } })
  const signOut = () => void run(async () => {
    try { if (session) await api('/auth/logout', session.token, {}) } finally { clearSession(); await wallet.disconnect() }
  })

  return <><header className="header">
      <div className="brand-row"><a className="brand" href="/" aria-label="Capture home"><img src="/capture-camera.png" alt="" /><span>CAPTURE</span></a>
        <span className="network-badge">DEVNET · TEST USDC</span>{session && <button className="text-button" disabled={busy} onClick={signOut}>Sign out</button>}
      </div>
      {session && seen && <nav className="nav" aria-label="Main">
        <button aria-current={page === 'calibrate' ? 'page' : undefined} disabled={busy} onClick={() => navigate('calibrate')}><Icon name="compass" />Calibrate <span aria-hidden="true">›</span></button>
        <button aria-current={page === 'balances' ? 'page' : undefined} disabled={busy} onClick={() => navigate('balances')}><Icon name="wallet" />Balances <span aria-hidden="true">›</span></button>
      </nav>}
    </header>
    <main id="main">
      {(error || walletError) && <div role="alert" className="alert"><span>{error || walletError}</span><button className="text-button" onClick={() => { setError(''); clearWalletError() }}>Dismiss</button></div>}
      <div aria-live="polite">{(confirmation || notice || busy) && <div className="status">{confirmation || notice || 'Loading…'}</div>}</div>
      {!seen ? <>
        <div className="hero"><div><Heading tag="Decentralized RLHF" title="HOW IT WORKS.">I judge a vision model's outputs and help align them with human preference. After a proof-of-human check and a slashable bond, my consensus-aligned answers earn test USDC on devnet.</Heading><div className="hero-actions"><button onClick={() => { writeStored('capture.seen', true); setSeen(true) }}>Get started <span aria-hidden="true">↗</span></button><span className="small">Stake. Judge. Earn.</span></div></div><div className="hero-art"><img src="/capture-camera.png" alt="Capture camera artwork" /><span className="art-label">A HUMAN PREFERENCE.</span></div></div>
        <div className="steps">{[['01', 'Stake', 'I deposit a slashable test-USDC bond.'], ['02', 'Judge', 'I compare two outputs (A/B) or rate one 1–5.'], ['03', 'Earn', 'Aligned judgments pay. Dissent earns nothing.']].map(([n,title,body]) => <Card key={n}><span className="step-number">{n}</span><h2>{title}</h2><p>{body}</p></Card>)}</div>
        <div className="two-column"><Examples /><div className="stack"><PayCard /><Card><span className="eyebrow">How consensus works</span><h2>Three independent judgments.</h2><p>K = 3 consensus decides pay. Preference uses the majority; ratings use the median.</p><p className="small">This produces majority-preference bias. Agreement is not an objective measure of quality.</p></Card></div></div>
        <Ladder /><div className="bottom-action"><button onClick={() => { writeStored('capture.seen', true); setSeen(true); window.scrollTo(0,0) }}>Get started ↗</button></div>
      </> : !session ? <div className="two-column sign-in"><div><Heading tag="01 / My wallet" title="SIGN IN.">I judge a vision model's outputs and earn test USDC when my answers agree with the consensus.</Heading><img className="sign-art" src="/capture-camera.png" alt="Capture camera artwork" /></div><Card><h2>Connect my wallet</h2><WalletPicker busy={busy} run={run} /><label className="age-check"><input type="checkbox" checked={over18} disabled={busy} onChange={event => setOver18(event.target.checked)} /><span>I confirm I am 18 or older</span></label><p className="small">This is my self-attestation. My wallet signature signs me in and does not authorize a token transfer.</p><button className="full" disabled={busy || !wallet.connected || !wallet.signMessage || !over18} onClick={() => void run(signIn)}>Sign in with wallet ↗</button>{wallet.connected && !wallet.signMessage && <p role="alert">My wallet must support message signing.</p>}<button className="text-button" disabled={busy} onClick={() => setSeen(false)}>Review how it works</button></Card></div>
      : !loaded || !profile || !stats ? <Card><h2>Loading my account</h2><p>Checking my stake and judgment standing.</p><button disabled={busy} onClick={reload}>Retry account load</button></Card> : <>
        {page === 'stake' && <><Heading tag="02 / My bond" title="STAKE TO JUDGE.">I pass a proof-of-human motion check, then post a slashable test-USDC bond in an on-chain escrow.</Heading><div className="two-column"><Card><span className="eyebrow">Minimum test-USDC bond</span><div className="pay-number">{money(profile.bond_test_usdc_units)}<small> USDC</small></div><p>My tokens are transferred into the contract. A warned bond is frozen from withdrawal; a second strike slashes the full bond to a penalty vault.</p><p className="small">Systematic disagreement can lead to a warning and then a slash. “Can't tell” is never penalized.</p></Card><Card><h2>My stake</h2>{profile.bonded ? <><p className="connected">✓ Bond deposited. I can judge now.</p><button className="full" disabled={busy} onClick={() => navigate('judge')}>Back to judging</button></> : <>
          {profile.usdc_funded && <p className="connected">✓ Test USDC funded.</p>}
          <button className="secondary full" disabled={busy || profile.faucet_mints >= profile.faucet_max} onClick={() => void run(async () => { const funded = await api<{ funded: boolean; already: boolean; mints: number; max: number }>('/bond/faucet', session.token, {}); await refresh(session); setNotice(funded.already ? 'My faucet allowance is used.' : 'Test USDC funded.') })}>Get test USDC ({profile.faucet_mints}/{profile.faucet_max})</button>
          {!wallet.connected && <WalletPicker busy={busy} run={run} />}
          {pending ? <><p className="small">I have a prepared deposit. I can check its status before sending another.</p>{pending.signature && <a className="small" target="_blank" rel="noreferrer" href={`https://explorer.solana.com/tx/${pending.signature}?cluster=devnet`}>View transaction ↗</a>}<button className="full" disabled={busy} onClick={() => void run(() => completeDeposit(pending))}>Recover deposit status</button>{!pending.signature && <button className="secondary full" disabled={busy || !wallet.connected} onClick={() => void run(async () => { const prepared = await api<Prepared>('/bond/deposit', session.token, {}); if (prepared.id === pending.id) { setNotice('This deposit is still valid. I can recover its status, or retry after it expires.'); return } storePending(null); setNotice('The previous deposit expired. I can now deposit again.'); })}>Check deposit expiry</button>}</> : <button className="full" disabled={busy || !profile.usdc_funded || !wallet.connected} onClick={() => void run(deposit)}>Deposit bond</button>}
          <p className="small">I fund test USDC first, then approve the deposit in my wallet on devnet. The faucet also provides test SOL for fees.</p>
        </>}</Card></div></>}
        {page === 'judge' && <><Heading title="JUDGE.">Compare two model outputs and pick the better one. Consensus-aligned judges earn test USDC on devnet.</Heading>
          {!profile.bonded ? <Card><h2>I need an active bond to judge.</h2><button disabled={busy} onClick={() => navigate('stake')}>Deposit the USDC bond</button></Card> : pair ? <>{submitRetry && <div className="alert"><p>My submission needs confirmation. I can retry the same answer to check its status.</p><button disabled={busy} onClick={() => void run(() => vote(submitRetry.choice, submitRetry.rating))}>Retry submission</button></div>}<PairView key={`${pair.pair_id}-${pairVersion}`} pair={pair} busy={busy || !!submitRetry} submit={(choice,rating) => void run(() => vote(choice,rating))} retry={() => void run(() => next(session))} /></> : <Card><h2>{busy ? 'Loading my next task…' : 'No pairs to judge right now'}</h2><p>I can check again for new tasks.</p><button disabled={busy} onClick={reload}>Refresh</button></Card>}
          <Guidance rating={pair?.task_type === 'rating'} /><JudgeStats stats={stats} />
          <p className="small">K = 3 consensus. Preference follows the majority; ratings use the median. This dataset reflects majority-preference bias.</p></>}
        {page === 'balances' && <><Heading title="BALANCES.">Earned in test USDC, staked in test USDC. Devnet only, not real value.</Heading><Balances stats={stats} /><Ladder level={stats.level} /><div className="button-row"><button className="secondary" disabled={busy} onClick={reload}><Icon name="repeat" />Refresh</button><button disabled={busy} onClick={() => navigate('judge')}><Icon name="arrow" />Back to judging</button></div><button className="text-button stake-link" disabled={busy} onClick={() => navigate('stake')}>Manage my bond</button></>}
        {page === 'calibrate' && <><Heading title="CALIBRATE.">How to judge, what it pays, and where I stand.</Heading><Examples stats={stats} /><Card className="coming-soon"><Icon name="video" /><div><h2>VIDEO / FRAME SEQUENCE</h2><span className="chip">COMING SOON</span><p>Judge a short motion clip instead of a still frame. The next tier.</p></div></Card><PayCard stats={stats} /><Standing stats={stats} /><div className="button-row"><button className="secondary" disabled={busy} onClick={reload}><Icon name="repeat" />Refresh</button><button disabled={busy} onClick={() => navigate('judge')}><Icon name="arrow" />Back to judging</button></div></>}

      </>}
    </main><footer><strong>CAPTURE</strong><span>Decentralized RLHF · Vision-model output preference judging</span><span>Designed for mobile</span><span>TESTNET · No real value</span></footer>
  </>
}
