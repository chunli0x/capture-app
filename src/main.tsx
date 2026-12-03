import { StrictMode, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react'
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets'
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base'
import { clusterApiUrl } from '@solana/web3.js'
import { Buffer } from 'buffer'
import App from './App'
import './style.css'

;(globalThis as typeof globalThis & { Buffer: typeof Buffer }).Buffer = Buffer
function Root() {
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter({ network: WalletAdapterNetwork.Devnet })], [])
  const [walletError, setWalletError] = useState('')
  return <ConnectionProvider endpoint={clusterApiUrl('devnet')}><WalletProvider wallets={wallets} autoConnect onError={() => setWalletError('Wallet connection was not completed. I can open my wallet and try again.')}>
    <App walletError={walletError} clearWalletError={() => setWalletError('')} />
  </WalletProvider></ConnectionProvider>
}
createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)
