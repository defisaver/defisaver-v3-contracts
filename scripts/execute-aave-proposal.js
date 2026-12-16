const path = require('path');

require('dotenv-safe').config({
    path: path.resolve(__dirname, '../.env'),
    example: path.resolve(__dirname, '../.env.example'),
});

const ethers = require('ethers');

const { parseArgs } = require('util');
const { chainIds } = require('./utils/fork');

const GOVERNANCE = '0x9AEE0B04504CeF83A65AC3f0e838D0593BCb2BC7';
// The 14 static fields preceding payloads in Governance V3 are unused here.
const GOVERNANCE_ABI = [
    'function getProposal(uint256 id) view returns (tuple(bytes32[14] metadata, tuple(uint256 chainId, uint8 accessLevel, address controller, uint40 payloadId)[] payloads))',
];
const MAINNET_CONTROLLER = '0xdAbad81aF85554E9ae636395611C58F7eC1aAEc5';

const IMPERSONATED_ACCOUNT_BALANCE = ethers.utils.parseEther('100');
const MAX_UINT40 = ethers.BigNumber.from(2).pow(40).sub(1);

const PAYLOAD_STATE = {
    None: 0,
    Created: 1,
    Queued: 2,
    Executed: 3,
    Cancelled: 4,
    Expired: 5,
};

const PAYLOAD_STATE_NAME = Object.fromEntries(
    Object.entries(PAYLOAD_STATE).map(([name, value]) => [value, name]),
);

const PAYLOADS_CONTROLLER_ABI = [
    'function getPayloadById(uint40 payloadId) view returns (tuple(address creator, uint8 maximumAccessLevelRequired, uint8 state, uint40 createdAt, uint40 queuedAt, uint40 executedAt, uint40 cancelledAt, uint40 expirationTime, uint40 delay, uint40 gracePeriod, tuple(address target, bool withDelegateCall, uint8 accessLevel, uint256 value, string signature, bytes callData)[] actions) payload)',
    'function CROSS_CHAIN_CONTROLLER() view returns (address)',
    'function MESSAGE_ORIGINATOR() view returns (address)',
    'function ORIGIN_CHAIN_ID() view returns (uint256)',
    'function receiveCrossChainMessage(address originSender, uint256 originChainId, bytes message)',
    'function executePayload(uint40 payloadId) payable',
];

function parsePayloadId(value) {
    if (!value || !/^\d+$/.test(value)) {
        throw new Error('Payload ID must be a non-negative integer.');
    }

    const payloadId = ethers.BigNumber.from(value);
    if (payloadId.gt(MAX_UINT40)) {
        throw new Error('Payload ID exceeds the uint40 range.');
    }

    return payloadId;
}

function getState(payload) {
    return ethers.BigNumber.from(payload.state).toNumber();
}

function printState(payloadId, payload) {
    const state = getState(payload);
    console.log(
        `Payload ${payloadId.toString()}: ${PAYLOAD_STATE_NAME[state] || `Unknown (${state})`}`,
    );
}

async function fundAccount(provider, account) {
    await provider.send('tenderly_setBalance', [
        [account],
        ethers.utils.hexValue(IMPERSONATED_ACCOUNT_BALANCE),
    ]);
}

async function sendTransactionAs(controller, from, data, label) {
    const { provider } = controller;
    await fundAccount(provider, from);

    const txHash = await provider.send('eth_sendTransaction', [
        {
            from,
            to: controller.address,
            data,
        },
    ]);
    console.log(`${label} tx: ${txHash}`);

    const receipt = await provider.waitForTransaction(txHash);
    if (!receipt || receipt.status !== 1) {
        throw new Error(`${label} transaction failed.`);
    }
}

async function queuePayload(provider, controller, payloadId, payload) {
    const [crossChainController, messageOriginator, originChainId] = await Promise.all([
        controller.CROSS_CHAIN_CONTROLLER(),
        controller.MESSAGE_ORIGINATOR(),
        controller.ORIGIN_CHAIN_ID(),
    ]);

    const message = ethers.utils.defaultAbiCoder.encode(
        ['uint40', 'uint8', 'uint40'],
        [
            payloadId,
            payload.maximumAccessLevelRequired,
            ethers.BigNumber.from(payload.createdAt).add(1),
        ],
    );
    const data = controller.interface.encodeFunctionData('receiveCrossChainMessage', [
        messageOriginator,
        originChainId,
        message,
    ]);

    await sendTransactionAs(controller, crossChainController, data, 'Queue');

    const queuedPayload = await controller.getPayloadById(payloadId);
    if (getState(queuedPayload) !== PAYLOAD_STATE.Queued) {
        throw new Error(
            `Payload delivery did not queue the payload; current state is ${
                PAYLOAD_STATE_NAME[getState(queuedPayload)] || getState(queuedPayload)
            }.`,
        );
    }

    printState(payloadId, queuedPayload);
    return queuedPayload;
}

async function advanceToExecutionTime(provider, payload) {
    const block = await provider.getBlock('latest');
    const executionTimestamp = ethers.BigNumber.from(payload.queuedAt)
        .add(payload.delay)
        .add(1)
        .toNumber();

    if (block.timestamp >= executionTimestamp) return;

    const seconds = executionTimestamp - block.timestamp;
    await provider.send('evm_increaseTime', [seconds]);
    await provider.send('evm_mine', []);
    console.log(`Advanced fork time by ${seconds} seconds.`);
}

async function resolvePayload(proposalId, chainId) {
    if (!/^\d+$/.test(proposalId) || !process.env.ETHEREUM_NODE) {
        throw new Error('A numeric proposal ID and ETHEREUM_NODE are required.');
    }
    const ethereum = new ethers.providers.JsonRpcProvider(process.env.ETHEREUM_NODE);
    if ((await ethereum.getNetwork()).chainId !== chainIds.mainnet) {
        throw new Error('ETHEREUM_NODE must point to Ethereum mainnet.');
    }
    const governance = new ethers.Contract(GOVERNANCE, GOVERNANCE_ABI, ethereum);
    const { payloads } = await governance.getProposal(proposalId);
    const matches = payloads.filter((item) => item.chainId.eq(chainId));
    if (matches.length !== 1) {
        throw new Error(
            `Proposal ${proposalId} has ${matches.length} payloads for chain ${chainId}. Expected one.`,
        );
    }
    return matches[0];
}

// node scripts/execute-aave-proposal.js 514
// node scripts/execute-aave-proposal.js --proposal 553 --network linea [--check]
// For networks outside utils/fork.js, also supply --chain-id <id>.
async function main() {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: {
            proposal: { type: 'string' },
            network: { type: 'string', default: 'mainnet' },
            'chain-id': { type: 'string' },
            check: { type: 'boolean' },
        },
    });
    const { network, proposal } = values;
    const knownId = chainIds[network];
    const chainId = Number(values['chain-id'] ?? knownId);
    if (
        !/^[a-z0-9-]+$/.test(network) ||
        !Number.isSafeInteger(chainId) ||
        chainId < 1 ||
        (knownId && knownId !== chainId)
    ) {
        throw new Error('Invalid network or chain ID. Provide --chain-id for unlisted networks.');
    }
    if (
        proposal === undefined
            ? positionals.length !== 1 || chainId !== 1
            : positionals.length !== 0
    ) {
        throw new Error('Use <mainnet-payload-id> or --proposal <id> --network <network>.');
    }
    if (!process.env.FORK_ID) {
        throw new Error('FORK_ID is missing from .env.');
    }

    const rpcUrl = `https://virtual.${network}.eu.rpc.tenderly.co/${process.env.FORK_ID}`;
    const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
    const fork = await provider.getNetwork();
    if (fork.chainId !== chainId) {
        throw new Error(`Expected ${network} chain ID ${chainId}, received ${fork.chainId}.`);
    }

    const { controller: address, payloadId } =
        proposal === undefined
            ? { controller: MAINNET_CONTROLLER, payloadId: parsePayloadId(positionals[0]) }
            : await resolvePayload(proposal, chainId);
    console.log(`Tenderly ${network} (${chainId}), controller ${address}`);
    const controller = new ethers.Contract(address, PAYLOADS_CONTROLLER_ABI, provider);
    let payload = await controller.getPayloadById(payloadId);
    const initialState = getState(payload);
    printState(payloadId, payload);

    if (values.check) return;

    if (initialState === PAYLOAD_STATE.Executed) {
        console.log('No work needed.');
        return;
    }

    if (initialState === PAYLOAD_STATE.Created) {
        payload = await queuePayload(provider, controller, payloadId, payload);
    } else if (initialState !== PAYLOAD_STATE.Queued) {
        throw new Error(
            `Payload cannot be executed from state ${
                PAYLOAD_STATE_NAME[initialState] || `Unknown (${initialState})`
            }.`,
        );
    }

    await advanceToExecutionTime(provider, payload);

    const executeData = controller.interface.encodeFunctionData('executePayload', [payloadId]);
    // Execution is permissionless. Keep the creator's fork balance untouched.
    const executor = ethers.Wallet.createRandom().address;
    await sendTransactionAs(controller, executor, executeData, 'Execute');

    const executedPayload = await controller.getPayloadById(payloadId);
    if (getState(executedPayload) !== PAYLOAD_STATE.Executed) {
        throw new Error(
            'Payload execution transaction succeeded, but the payload is not Executed.',
        );
    }

    printState(payloadId, executedPayload);
}

main().catch((error) => {
    const message =
        (error.error && error.error.data && error.error.data.message) ||
        (error.error && error.error.message) ||
        error.reason ||
        error.message ||
        String(error);

    const safeMessage = [process.env.FORK_ID, process.env.ETHEREUM_NODE]
        .filter(Boolean)
        .reduce((result, secret) => result.split(secret).join('[redacted]'), String(message));
    console.error(`Error: ${safeMessage}`);
    process.exitCode = 1;
});
