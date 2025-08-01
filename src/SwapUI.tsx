// SwapUI.tsx
import { useState } from 'react';
import { WalletMultiButton, WalletDisconnectButton } from '@solana/wallet-adapter-react-ui';
import { useWallet } from '@solana/wallet-adapter-react';
import { VersionedTransaction } from '@solana/web3.js';
import {
    Connection,
    clusterApiUrl
} from '@solana/web3.js';
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
const currencies = [
    {
        name: 'SOL',
        mint: 'So11111111111111111111111111111111111111112',
        decimals: 9
    },
    {
        name: 'USDC',
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        decimals: 6
    },
];

export default function SwapUI() {
    const wallet = useWallet();
    const [quoteResponse, setQuoteResponse] = useState<any>(null);
    const [fromToken, setFromToken] = useState(currencies[0].mint);
    const [outputMint, setOutputMint] = useState(currencies[1].mint);
    const [amount, setAmount] = useState<number>(0);
    const [outAmt, setOutAmount] = useState(0);

    const connection = new Connection(clusterApiUrl(WalletAdapterNetwork.Devnet), 'confirmed');
    const apiHandler = async () => {
        const fromDecimals = currencies.find(c => c.mint === fromToken)!.decimals;

        const outDecimals = currencies.find(c => c.mint === outputMint)!.decimals;
        const amountInBaseUnits = BigInt(amount * 10 ** fromDecimals).toString();

        const url = `https://quote-api.jup.ag/v6/quote?inputMint=${fromToken}&outputMint=${outputMint}&amount=${amountInBaseUnits}&slippageBps=50`;
        const quoteRes = await fetch(url);
        const body = await quoteRes.json();
        console.log(body);

        setOutAmount(parseFloat(body.outAmount) / 10 ** outDecimals);
        setQuoteResponse(body);
    };

    const swaphandler = async () => {
        if (!wallet.connected || !wallet.publicKey || !quoteResponse) return;

        const res = await fetch('https://lite-api.jup.ag/swap/v1/swap', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                quoteResponse,
                userPublicKey: wallet.publicKey.toBase58(),
                dynamicComputeUnitLimit: true,
                dynamicSlippage: true,
                prioritizationFeeLamports: {
                    priorityLevelWithMaxLamports: {
                        maxLamports: 1000000,
                        priorityLevel: 'veryHigh',
                    }
                }
            })
        });

        const result = await res.json();
        const swapResponse = result
        console.log(result);
        const transactionBase64 = swapResponse.swapTransaction
        const transaction = VersionedTransaction.deserialize(Buffer.from(transactionBase64, 'base64'));
        console.log('Before signing:', transaction);
        // @ts-ignore
        const signedTx = await wallet.signTransaction(transaction);

        const txid = await connection.sendRawTransaction(signedTx.serialize());
        console.log("✅ Transaction sent with Txid:", txid);
        await connection.confirmTransaction(txid, 'confirmed');
        console.log("✅ Transaction confirmed!");

    };

    return (
        <div className='h-[100vh] flex flex-col justify-center items-center gap-5 p-3'>
            <WalletMultiButton />
            <WalletDisconnectButton />

            <div className="flex items-center gap-4">
                <label className='text-3xl'>From Token:</label>
                <select value={fromToken} onChange={(e) => setFromToken(e.target.value)} className='w-40 border rounded-full'>
                    {currencies.map((token, idx) => (
                        <option key={idx} value={token.mint}>{token.name}</option>
                    ))}
                </select>
            </div>

            <div className="flex items-center gap-4">
                <label className='text-3xl'>To Token:</label>
                <select value={outputMint} onChange={(e) => setOutputMint(e.target.value)} className='w-40 border rounded-full'>
                    {currencies.map((token, idx) => (
                        <option key={idx} value={token.mint}>{token.name}</option>
                    ))}
                </select>
            </div>

            <input
                type="number"
                value={amount}
                className='w-40'
                onChange={(e) => setAmount(parseFloat(e.target.value))}
            />
            <button onClick={apiHandler}>Get Price</button>

            {outAmt > 0 && (
                <div>
                    You will get {outAmt.toFixed(6)} {currencies.find(e => e.mint === outputMint)?.name}
                </div>
            )}

            <button onClick={swaphandler} disabled={!wallet.connected || !quoteResponse}>
                Swap
            </button>
        </div>
    );
}
