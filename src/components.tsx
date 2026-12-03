import { useState, type ReactNode } from 'react'
import { money, percent, type Pair, type Stats } from './api'
import { Icon, type IconName } from './icons'
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>
}
export function Heading({ tag, title, children }: { tag?: string; title: string; children: ReactNode }) {
  return <div className="heading">{tag && <span className="eyebrow">{tag}</span>}<h1><span>{title}</span><span className="chevrons" aria-hidden="true">»</span></h1><p>{children}</p></div>
}
export const tiers: { name: string; multiplier: string; icon: IconName }[] = [
  { name: 'Scout', multiplier: '1.00', icon: 'compass' },
  { name: 'Regular', multiplier: '1.10', icon: 'repeat' },
  { name: 'Veteran', multiplier: '1.25', icon: 'shield' },
  { name: 'Expert', multiplier: '1.50', icon: 'medal' },
  { name: 'Pathfinder', multiplier: '2.00', icon: 'flag' },
]
export function Ladder({ level }: { level?: number }) {
  return <Card className="ladder-card"><h2 className="section-label">LEVEL LADDER</h2>
    <ol className="track">{tiers.map((tier, index) => <li key={tier.name} aria-current={index === level ? 'step' : undefined}>
      <span className="tier-icon"><Icon name={tier.icon} /></span><div><strong>{tier.name}</strong><span>×{tier.multiplier}</span></div>
      {index === level && <span className="you-badge">YOU</span>}
    </li>)}</ol><p className="small">Agreement rate: rolling last 100 judged pairs.<br />Level follows the rate; higher agreement raises the pay multiplier.</p>
  </Card>
}
export function Guidance({ rating }: { rating: boolean }) {
  const steps: [string, string, IconName][] = [
    ['Read', rating ? 'Review the task and output.' : 'Review the task and both outputs.', 'read'],
    ['Compare', rating ? 'Consider the task criteria.' : 'Look closely at both images.', 'eye'],
    ['Choose', rating ? 'Score the output against the criteria.' : 'Pick the output that best meets the task.', 'choose'],
  ]
  return <Card className="guidance"><ol aria-label="Read, compare, choose">{steps.map(([title, body, icon], i) => <li key={title}>
    <div className="guidance-symbol"><span className="topic-number">{i + 1}</span><Icon name={icon} /></div><h2>{title}</h2><p>{body}</p>
  </li>)}</ol></Card>
}
export function Examples({ stats }: { stats?: Stats }) {
  return <Card className="examples"><h2 className="section-label">HOW TO JUDGE</h2>
    <div className="topic"><span className="topic-number">1</span><Icon name="eye" /><div><h3>Preference</h3><p>Pick the better output.</p></div></div>
    <div className="example-pair"><div><strong>A</strong><span>Output A</span></div><span className="compare-pill">Compare both<Icon name="repeat" /></span><div><strong>B</strong><span>Output B</span></div></div>
    <div className="topic"><span className="topic-number">2</span><Icon name="medal" /><div><h3>Rating</h3><p>Score one output 1–5.</p></div></div>
    <div className="rating-example" aria-label="Rating scale from 1 to 5">{[1,2,3,4,5].map(n => <span key={n}>{n}</span>)}</div>
    <div className="topic"><span className="topic-number">3</span><Icon name="chat" /><div><h3>Can't tell</h3><p>{stats ? `Always an option. Pays $${money(stats.flat_usdc)} and reroutes the pair.` : 'Always an option. Reroutes the pair and is never penalized.'}</p></div></div>
  </Card>
}
export function alignedPay(stats: Stats) {
  const units = Math.trunc(stats.base_usdc * stats.rate_multiplier)
  return Number.isFinite(units) ? (units / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 }) : '—'
}
export function PayCard({ stats }: { stats?: Stats }) {
  return <Card className="pay-card"><h2 className="section-label yellow-label">WHAT YOU EARN</h2>
    <div className="pay-row"><span className="feature-icon blue-icon"><Icon name="coins" /></span><div><h3>Aligned judgment</h3>{stats ? <><div className="pay-number">${alignedPay(stats)}</div><p className="small">Base ${money(stats.base_usdc)} USDC × {stats.rate_multiplier.toFixed(2)} multiplier.</p></> : <p>Base rate × your level multiplier. Sign in to see current rates.</p>}</div></div>
    <div className="pay-row"><span className="feature-icon"><Icon name="scales" /></span><div><h3>Dissent</h3><div className="pay-number">$0</div></div></div>
    <div className="pay-row"><span className="feature-icon coral-icon"><Icon name="chat" /></span><div><h3>“Can't tell”</h3>{stats ? <div className="pay-number">${money(stats.flat_usdc)}<small> flat.</small></div> : <p>A flat payment, with no penalty.</p>}</div></div>
    <p className="disclosure"><Icon name="info" />Paid in test USDC on devnet, not real value.</p>
  </Card>
}
export function Standing({ stats }: { stats: Stats }) {
  return <Card className="standing-card"><h2 className="section-label">YOUR STANDING</h2><div className="standing-summary"><div className="standing-value">{percent(stats.agreement_rate)}</div><div><span className="note-pill">Your agreement rate.</span><p>Agreement with the crowd</p></div></div><dl className="metrics">
    {([['Judged', stats.judged_count, 'list'], ['Level', stats.level_name, 'compass'], ['Earned', `${money(stats.earned_usdc)} USDC`, 'coins'], ['Warnings', stats.warnings, 'warning']] as const).map(([label, value, icon]) => <div key={label}><Icon name={icon} /><div><dt>{label}</dt><dd>{value}</dd></div></div>)}
  </dl></Card>
}
export function JudgeStats({ stats }: { stats: Stats }) {
  return <Card className="judge-stats"><h2 className="section-label plain-label">YOUR JUDGE STATS</h2><div className="stats-grid">
    <div><span className="tier-icon"><Icon name={tiers[stats.level]?.icon || 'compass'} /></span><strong>{stats.level_name}</strong></div>
    <div><strong>{percent(stats.agreement_rate)}</strong><span>Agreement</span></div>
    <div><strong>×{stats.rate_multiplier.toFixed(2)}</strong><span>Rate</span></div>
    <div><strong>{money(stats.staked_usdc)}<small> USDC</small></strong><span>Staked</span></div>
    </div><p className="stats-summary">{stats.judged_count} judged · {stats.warnings} warnings</p>
    <p className="small pay-line">Per aligned answer: base ${money(stats.base_usdc)} × {stats.rate_multiplier.toFixed(2)} = ${alignedPay(stats)} USDC · Can't tell: ${money(stats.flat_usdc)} flat.</p>
  </Card>
}
export function Balances({ stats }: { stats: Stats }) {
  const balances: [string, number, IconName][] = [['Earned', stats.earned_usdc, 'coins'], ['Pending', Math.max(0, stats.earned_usdc - stats.settled_usdc), 'clock'], ['Settled', stats.settled_usdc, 'check'], ['Staked', stats.staked_usdc, 'lock']]
  return <Card className="balance-card"><h2 className="section-label">YOUR BALANCE</h2><dl className="balance-grid">{balances.map(([label, value, icon]) => <div key={label}><span className={`feature-icon ${icon}-icon`}><Icon name={icon} /></span><div><dt>{label}</dt><dd>{money(value)}<small> USDC</small></dd></div></div>)}</dl>
    <p>{stats.level_name} · ×{stats.rate_multiplier.toFixed(2)} rate · {stats.warnings} warnings</p><p className="small">Pending is recorded earnings awaiting settlement. Unresolved judgments are not yet earnings.</p>
  </Card>
}
export function PairView({ pair, busy, submit, retry }: { pair: Pair; busy: boolean; submit: (choice: string | null, rating: number | null) => void; retry: () => void }) {
  const [loaded, setLoaded] = useState<Record<number, boolean>>({})
  const [failed, setFailed] = useState(false)
  const rating = pair.task_type === 'rating'
  const urls = rating ? [pair.output_a_url || pair.output_b_url] : [pair.output_a_url, pair.output_b_url]
  const supported = pair.media_type === 'image'
  const missing = urls.some(url => !url)
  const ready = supported && !failed && !missing && urls.every((_, index) => loaded[index])
  return <Card className="task-card"><div className="section-top"><span className="eyebrow">{rating ? 'Rating' : 'A/B preference'}</span><span className="chip">K = 3 consensus</span></div>
    <h2>{rating ? 'Rate this output (1–5)' : 'Which output is better?'}</h2>
    {pair.rubric && <p className="rubric">{pair.rubric}</p>}
    {!supported ? <p className="notice">Video / frame sequence · COMING SOON</p> : <div className={`outputs ${rating ? 'single' : ''}`}>
      {urls.map((url, index) => <figure key={index}><figcaption>{rating ? 'Output' : index === 0 ? 'A' : 'B'}</figcaption>
        {url ? <img src={url} alt={rating ? 'Model output to rate' : `Model output ${index === 0 ? 'A' : 'B'}`} onLoad={() => setLoaded(state => ({ ...state, [index]: true }))} onError={() => setFailed(true)} /> : <div className="missing">No image available</div>}
      </figure>)}
    </div>}
    {(failed || missing) && <p role="alert" className="error-text">I couldn't load an image. Voting is disabled until all images load.</p>}
    {!ready && !failed && !missing && supported && <p role="status" className="small">Loading images…</p>}
    {rating ? <div className="rating-buttons">{[1,2,3,4,5].map(n => <button key={n} disabled={busy || !ready} onClick={() => submit(null, n)} aria-label={`Rate ${n}`}>{n}</button>)}</div> : <div className="choice-buttons"><button disabled={busy || !ready} onClick={() => submit('a', null)}>A</button><button disabled={busy || !ready} onClick={() => submit('b', null)}>B</button></div>}
    <div className="cant-tell"><span className="note-pill" id="unsure-note">Unsure? Choose this.</span><button className="secondary full" aria-describedby="unsure-note" disabled={busy || !ready} onClick={() => submit('cant_tell', null)}><Icon name="chat" />Can't tell</button></div>
    {(!ready && (failed || missing || !supported)) && <button className="secondary full" disabled={busy} onClick={retry}>Retry loading task</button>}
    <p className="small">My judgment is final once submitted. “Can't tell” is never penalized.</p>
  </Card>
}
