import { fromNano, internal, toNano } from '@ton/core';
import { mnemonicToPrivateKey } from 'ton-crypto';
import { WalletContractV4, TonClient } from '@ton/ton';
import dotenv from 'dotenv';
import { getWallets } from './readWallet';
import { sleep } from '@ton/blueprint';
dotenv.config();

export async function execute() {
    const secretString = process.env.WALLET_MNEMONIC;
    const secretKeys = secretString?.split(' ');
    const keyPair = await mnemonicToPrivateKey(secretKeys!);
    const workchain = 0; // Usually you need a workchain 0
    const wallet = WalletContractV4.create({
        workchain,
        publicKey: keyPair.publicKey,
    });

    const tonClient = new TonClient({
        endpoint: process.env.TON_RPC!,
        apiKey: process.env.API_KEY,
    });

    const sender = wallet.sender(tonClient.provider(wallet.address), keyPair.secretKey);
    const wallets = await getWallets();
    const balanceMasterWallet = Number(fromNano(await wallet.getBalance(tonClient.provider(wallet.address))));
    const medium = balanceMasterWallet / (wallets.length + 1);
    console.log('Balance master wallet', balanceMasterWallet);
    for (const w of wallets) {
        const seqno = await wallet.getSeqno(tonClient.provider(wallet.address));
        const balanceWalletTransfer = Number(fromNano(await w.getBalance(tonClient.provider(w.address))));
        let amount = medium - balanceWalletTransfer;
        amount = 300
        console.log('balance wallet transfer', balanceWalletTransfer);
        if (amount < 0) {
            continue;
        }
        await wallet.sendTransfer(tonClient.provider(wallet.address), {
            seqno: seqno,
            secretKey: keyPair.secretKey,
            messages: [
                internal({
                    to: w.address,
                    value: toNano(amount),
                    bounce: false,
                    init: w.init,
                }),
            ],
        });
        await sleep(5000);
        console.log('transfer money to ', w.address.toString(), amount);
    }
}

execute().then();
