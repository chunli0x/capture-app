export type Profile = {
  wallet: string; over_18: boolean; bonded: boolean; usdc_funded: boolean;
  faucet_mints: number; faucet_max: number; bond_test_usdc_units: number;
  staked_usdc: number; warnings: number; level: number; level_name: string; rate_multiplier: number;
}
export type Stats = {
  calibrated: boolean; calibration_progress: { completed: number; required: number; correct: number | null };
  agreement_rate: number; judged_count: number; level: number; level_name: string;
  base_usdc: number; flat_usdc: number; rate_multiplier: number; staked_usdc: number; warnings: number; earned_usdc: number; settled_usdc: number;
}
export type Pair = {
  kind: string; pair_id: string; task_type: 'preference' | 'rating'; media_type: string;
  output_a_url: string | null; output_b_url: string | null; rubric: string | null;
  calibrated: boolean; calibration_remaining: number;
}
export type Prepared = { id: string; transaction_base64: string; last_valid_block_height: number; confirmed: boolean; signature: string | null }
export type Pending = { id: string; wallet: string; signature?: string }
export type Session = { token: string; wallet: string }
export class ApiError extends Error {
  status: number
  constructor(status: number) {
    super(status === 401 ? 'My session has expired. I need to sign in again.'
      : status === 403 ? 'My bond is not active, or this action is unavailable for my account. I can check my stake and warnings.'
      : status === 409 ? 'This action is already recorded or is not ready. I can refresh to check its status.'
      : status === 429 ? 'Too many requests. I can try again shortly.'
      : status === 503 ? 'The devnet service is temporarily unavailable. I can retry shortly.'
      : 'The request could not be completed. I can try again.')
    this.status = status
  }
}
export async function api<T>(path: string, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(45000),
  })
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}
export async function confirmPending(pending: Pending, token: string, progress: (attempt: number) => void) {
  for (let attempt = 1; attempt <= 10; attempt++) {
    progress(attempt)
    try {
      return await api<Prepared>(`/transactions/${encodeURIComponent(pending.id)}/${pending.signature ? 'confirm' : 'reconcile'}`, token,
        pending.signature ? { signature: pending.signature } : {})
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 503 || attempt === 10) throw error
      await new Promise(resolve => setTimeout(resolve, 1500))
    }
  }
}
export function readStored<T>(key: string, session = false): T | null {
  try { return JSON.parse((session ? sessionStorage : localStorage).getItem(key) || 'null') } catch { return null }
}
export function writeStored(key: string, value: unknown, session = false) {
  try {
    const storage = session ? sessionStorage : localStorage
    if (value === null) storage.removeItem(key)
    else storage.setItem(key, JSON.stringify(value))
  } catch { /* In-memory state still supports the current session. */ }
}
export const money = (units: number) => Number.isFinite(units) ? (units / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 6 }) : '—'
export const percent = (rate: number) => `${Math.round(rate * 100)}%`
