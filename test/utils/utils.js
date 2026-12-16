const fs = require('fs');
const hre = require('hardhat');
const { getAssetInfo, getAssetInfoByAddress } = require('@defisaver/tokens');
const { expect } = require('chai');
const storageSlots = require('../storageSlots.json');

const { BigNumber } = hre.ethers;
const erc20Artifact = 'contracts/interfaces/token/IERC20.sol:IERC20';

const { findAllFiles } = require('../../scripts/hardhat-tasks-functions');

const { deployAsOwner, deployContract } = require('../../scripts/utils/deployer');

const { createSafe, executeSafeTx } = require('./safe');

const addrs = {
    mainnet: {
        PROXY_REGISTRY: '0x4678f0a6958e4D2Bc4F1BAF7Bc52E8F3564f3fE4',
        REGISTRY_ADDR: '0x287778F121F134C66212FB16c9b53eC991D32f5b',
        PROXY_AUTH_ADDR: '0x149667b6FAe2c63D1B4317C716b0D0e4d3E2bD70',
        OWNER_ACC: '0xBc841B0dE0b93205e912CFBBd1D0c160A1ec6F00',
        USDC_ADDR: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
        WETH_ADDRESS: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
        DAI_ADDRESS: '0x6b175474e89094c44da98b954eedeac495271d0f',
        ETH_ADDR: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
        TOKEN_GROUP_REGISTRY: '0xcA49e64FE1FE8be40ED30F682edA1b27a6c8611c',
        FEE_RECEIVER: '0x6467e807dB1E71B9Ef04E0E3aFb962E4B0900B2B',
        TX_SAVER_FEE_RECEIVER: '0x0eD7f3223266Ca1694F85C23aBe06E614Af3A479',
        FEE_RECIPIENT_ADDR: '0x39C4a92Dc506300c3Ea4c67ca4CA611102ee6F2A',
        EXCHANGE_OWNER_ADDR: '0xBc841B0dE0b93205e912CFBBd1D0c160A1ec6F00',
        WRAPPER_EXCHANGE_REGISTRY: '0x6E6e95bC0Da741c835a3570F9681d5B0D00B4E3A',
        SubProxy: '0x88B8cEb76b88Ee0Fb7160E6e2Ad86055a32D72d4',
        UNISWAP_WRAPPER: '0x6cb48F0525997c2C1594c89e0Ca74716C99E3d54',
        UNISWAP_V3_WRAPPER: '0xe1D5DfCc45363296aEa5A03213F9d377B57bB746',
        UNIV3_WRAPPER: '0xA250D449e8246B0be1ecF66E21bB98678448DEF5',
        FEED_REGISTRY: '0x47Fb2585D2C56Fe188D0E6ec628a38b74fCeeeDf',
        COMET_USDC_ADDR: '0xc3d688B66703497DAA19211EEdff47f25384cdc3',
        COMET_USDC_REWARDS_ADDR: '0x1B0e765F6224C21223AeA2af16c1C46E38885a40',
        COMET_ETH_ADDR: '0xA17581A9E3356d9A858b789D68B4d866e593aE94',
        COMP_ADDR: '0xc00e94Cb662C3520282E6f5717214004A7f26888',
        CHICKEN_BONDS_VIEW: '0x809a93fd4a0d7d7906Ef6176f0b5518b418Da08f',
        AAVE_MARKET: '0x2f39d218133AFaB8F2B819B1066c7E434Ad94E9e',
        AAVE_V3_PRIME_MARKET: '0xcfBf336fe147D643B9Cb705648500e101504B16d',
        SPARK_MARKET: '0x02C3eA4e34C0cBd694D2adFa2c690EECbC1793eE',
        AAVE_V3_VIEW: '0xf4B715BB788cC4071061bd67dC8B56681460A2fF',
        ZRX_ALLOWLIST_ADDR: '0x4BA1f38427b33B8ab7Bb0490200dAE1F1C36823F',
        ZRX_ALLOWLIST_OWNER: '0xBc841B0dE0b93205e912CFBBd1D0c160A1ec6F00',
        AAVE_SUB_PROXY: '0xb9F73625AA64D46A9b2f0331712e9bEE19e4C3f7',
        ADMIN_VAULT: '0xCCf3d848e08b94478Ed8f46fFead3008faF581fD',
        ADMIN_ACC: '0x25eFA336886C74eA8E282ac466BdCd0199f85BB9',
        AVG_GAS_PRICE: 100,
        AAVE_V3_POOL_DATA_PROVIDER: '0x7B4EB56E7CD4b454BA8ff71E4518426369a138a3',
        CURVE_WRAPPER_V3: '0xdE73496DD6349829C6649aCaDe31FB1371528AC5',
        COMET_USDC_NATIVE_ADDR: '0xc3d688B66703497DAA19211EEdff47f25384cdc3',
        EXCHANGE_AGGREGATOR_REGISTRY_ADDR: '0x98eAC0Cb47951166b880E3a53477Fd3aa3bA6Ea8',
        SUB_STORAGE_ADDR: '0x1612fc28Ee0AB882eC99842Cde0Fc77ff0691e90',
        STRATEGY_STORAGE_ADDR: '0xF52551F95ec4A2B4299DcC42fbbc576718Dbf933',
        BUNDLE_STORAGE_ADDR: '0x223c6aDE533851Df03219f6E3D8B763Bd47f84cf',
        ZEROX_WRAPPER: '0x2463d84a4ACF9e01Bb28083CB3053f09bffAcc01',
        STRATEGY_EXECUTOR_ADDR: '0x8278DA54b4A47c0f6F4a0a4b00B6f31678f30181',
        REFILL_CALLER: '0x33fDb79aFB4456B604f376A45A546e7ae700e880',
        MORPHO_BLUE_VIEW: '0x10B621823D4f3E85fBDF759e252598e4e097C1fd',
        MIDNIGHT_ADDRESS: '0x471686c42792F93528B000beF54bC10E3aa2045f',
        FLUID_VAULT_T1_RESOLVER_ADDR: '0x814c8C7ceb1411B364c2940c4b9380e739e06686',
        COMP_V3_SUB_PROXY_ADDR: '0x2f62a2ec44ed48dd5f2d56b308558ac065e8b794',
        BOLD_ADDR: '0x6440f144b7e50D6a8439336510312d2F54beB01D',
        INSTADAPP_INDEX: '0x2971AdFa57b20E5a416aE5a708A8655A9c74f723',
        INSTADAPP_CONNECTORS_V2: '0x97b0B3A8bDeFE8cB9563a3c610019Ad10DB8aD11',
        SUMMERFI_FACTORY: '0xF7B75183A2829843dB06266c114297dfbFaeE2b6',
        SUMMERFI_GUARD: '0xCe91349d2A4577BBd0fC91Fe6019600e047f2847',
        DFS_SAFE_FACTORY: '0x905ade25b1f8f39cf470e39c5a768eaf1f91fd3e',
    },
    optimism: {
        PROXY_REGISTRY: '0x283Cc5C26e53D66ed2Ea252D986F094B37E6e895',
        REGISTRY_ADDR: '0xAf707Ee480204Ed6e2640B53cE86F680D28Afcbd',
        OWNER_ACC: '0xC9a956923bfb5F141F1cd4467126b3ae91E5CC33',
        WETH_ADDRESS: '0x4200000000000000000000000000000000000006',
        DAI_ADDRESS: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1',
        USDC_ADDR: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
        EXCHANGE_OWNER_ADDR: '0xc9a956923bfb5f141f1cd4467126b3ae91e5cc33',
        WRAPPER_EXCHANGE_REGISTRY: '0x4F07399419Ccf8265F82621A7a3f5077E62E1CE6',
        PROXY_AUTH_ADDR: '0xD6ae16A1aF3002D75Cc848f68060dE74Eccc6043',
        AAVE_MARKET: '0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb',
        SubProxy: '0xFF9f0B8d0a4270f98C52842d163fd34728109692',
        UNISWAP_V3_WRAPPER: '0x478A3E7a694bCc714AC50801A6144F656041FB7d',
        AAVE_V3_VIEW: '0xC20fA40Dd4f0D3f7431Eb4B6bc0614F36932F6Dc',
        AAVE_SUB_PROXY: '0x9E8aE909Af8A391b58f45819f0d36e4256991D19',
        AVG_GAS_PRICE: 0.001,
        TOKEN_GROUP_REGISTRY: '0x566b2a957D8FCE39D2744059d558F27aF52a70c0',
        ETH_ADDR: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
        ZRX_ALLOWLIST_ADDR: '0x52F6ae5aE5a8a6316c970d3a02C50b74c1a50bB8',
        ZRX_ALLOWLIST_OWNER: '0xc9a956923bfb5f141f1cd4467126b3ae91e5cc33',
        ADMIN_VAULT: '0x136b1bEAfff362530F98f10E3D8C38f3a3F3d38C',
        ADMIN_ACC: '0x98118fD1Da4b3369AEe87778168e97044980632F',
        AAVE_V3_POOL_DATA_PROVIDER: '0x69FA688f1Dc47d4B5d8029D5a35FB7a548310654',
        EXCHANGE_AGGREGATOR_REGISTRY_ADDR: '0x0290d314C3852bFaCBAa7F84cb67050A0594a909',
        SUB_STORAGE_ADDR: '0xb944291Ed31886b20030d0d4C47c7838d1d9eb97',
        STRATEGY_STORAGE_ADDR: '0xDdDE69c3Fd246D9D62f9712c814b333728f113A4',
        BUNDLE_STORAGE_ADDR: '0xc98C5312829006b2D4bBd47162d49B1aa6C275Ab',
        COMET_USDC_ADDR: '0x2e44e174f7D53F0212823acC11C01A11d58c5bCB',
        COMET_USDC_REWARDS_ADDR: '0x443EA0340cb75a160F31A440722dec7b5bc3C2E9',
        TX_SAVER_FEE_RECEIVER: '0x0eD7f3223266Ca1694F85C23aBe06E614Af3A479',
        ZEROX_WRAPPER: '0xF29dB48D22CA58bE97784d113390CC6e90590eCe',
        STRATEGY_EXECUTOR_ADDR: '0xf8BFE1adf836A11fF72cDFbe1Bc363D58b72Cc45',
        FEE_RECIPIENT_ADDR: '0x5b12C2B979CB3aB89DD4813837873bC4Dd1930D0',
        REFILL_CALLER: '0xaFdFC3814921d49AA412d6a22e3F44Cc555dDcC8',
        INSTADAPP_INDEX: '0x6CE3e607C808b4f4C26B7F6aDAeB619e49CAbb25',
        INSTADAPP_CONNECTORS_V2: '0x127d8cD0E2b2E0366D522DeA53A787bfE9002C14',
        SUMMERFI_FACTORY: '0xaaf64927BaFe68E389DE3627AA6b52D81bdA2323',
        SUMMERFI_GUARD: '0x916411367fC2f0dc828790eA03CF317eC74E24E4',
        DFS_SAFE_FACTORY: '0x28b6947c7f3cadcad6c5eaa07bb8b16896e44464',
    },
    arbitrum: {
        PROXY_REGISTRY: '0x283Cc5C26e53D66ed2Ea252D986F094B37E6e895',
        REGISTRY_ADDR: '0xBF1CaC12DB60819Bfa71A328282ecbc1D40443aA',
        OWNER_ACC: '0x926516E60521556F4ab5e7BF16A4d41a8539c7d1',
        WETH_ADDRESS: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
        DAI_ADDRESS: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1',
        USDC_ADDR: '0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8',
        USDC_NATIVE_ADDR: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
        EXCHANGE_OWNER_ADDR: '0x926516e60521556f4ab5e7bf16a4d41a8539c7d1',
        WRAPPER_EXCHANGE_REGISTRY: '0xa00d10EC5963f2bFca1863F974a57E79CF2Ce6Dd',
        FEE_RECEIVER: '0xe000e3c9428D539566259cCd89ed5fb85e655A01',
        TX_SAVER_FEE_RECEIVER: '0x0eD7f3223266Ca1694F85C23aBe06E614Af3A479',
        FEE_RECIPIENT_ADDR: '0xe000e3c9428D539566259cCd89ed5fb85e655A01',
        TOKEN_GROUP_REGISTRY: '0xb03fe103f54841821C080C124312059c9A3a7B5c',
        PROXY_AUTH_ADDR: '0xF3A8479538319756e100C386b3E60BF783680d8f',
        AAVE_MARKET: '0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb',
        SubProxy: '0x2edB8eb14e29F3CF0bd50958b4664C9EB1583Ec9',
        AAVE_V3_VIEW: '0xA74a85407D5A940542915458616aC3cf3f404E3b',
        UNISWAP_V3_WRAPPER: '0xC636Ea3cCFC9E13f59bd70248DafAD5F5413A09C',
        ETH_ADDR: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
        AAVE_SUB_PROXY: '0x29a172f04CF9C6a79EdF4dD2744F2d260b8b8FE4',
        UNISWAP_WRAPPER: '0x48ef488054b5c570cf3a2ac0a0697b0b0d34c431',
        ZRX_ALLOWLIST_ADDR: '0x5eD8e74b1caE57B0c68B3278B88589991FBa0750',
        ZRX_ALLOWLIST_OWNER: '0x926516e60521556f4ab5e7bf16a4d41a8539c7d1',
        COMET_USDC_ADDR: '0xA5EDBDD9646f8dFF606d7448e414884C7d905dCA',
        COMET_USDC_NATIVE_ADDR: '0x9c4ec768c28520B50860ea7a15bd7213a9fF58bf',
        COMET_USDC_REWARDS_ADDR: '0x88730d254A2f7e6AC8388c3198aFd694bA9f7fae',
        COMP_ADDR: '0x354A6dA3fcde098F8389cad84b0182725c6C91dE',
        ADMIN_VAULT: '0xd47D8D97cAd12A866900eEc6Cde1962529F25351',
        ADMIN_ACC: '0x6AFEA85cFAB61e3a55Ad2e4537252Ec05796BEfa',
        AAVE_V3_POOL_DATA_PROVIDER: '0x69FA688f1Dc47d4B5d8029D5a35FB7a548310654',
        EXCHANGE_AGGREGATOR_REGISTRY_ADDR: '0x61CAe57F2b01539e2a980d1e7A3942f458694108',
        AVG_GAS_PRICE: 0.5,
        SUB_STORAGE_ADDR: '0x24ab68395660b910BfBF1cc88BaA316BA06354eE',
        STRATEGY_STORAGE_ADDR: '0x6aeA695fcd0655650323e9dc5f80Ac0b15A91Da2',
        BUNDLE_STORAGE_ADDR: '0x8332F2a50A9a6C85a476e1ea33031681291cB694',
        ZEROX_WRAPPER: '0xca367C59489c9DC6962f078E783A2c771Abb4457',
        STRATEGY_EXECUTOR_ADDR: '0x7EC50D40C78A05dD9e8A93A222e21B2D2B29420B',
        REFILL_CALLER: '0xcbA094ae1B2B363886CC7f428206dB1b116834A2',
        FLUID_VAULT_T1_RESOLVER_ADDR: '0xD6373b375665DE09533478E8859BeCF12427Bb5e',
        INSTADAPP_INDEX: '0x1eE00C305C51Ff3bE60162456A9B533C07cD9288',
        INSTADAPP_CONNECTORS_V2: '0x67fCE99Dd6d8d659eea2a1ac1b8881c57eb6592B',
        SUMMERFI_FACTORY: '0xCcB155E5B2A3201d5e10EdAa6e9F908871d1722B',
        SUMMERFI_GUARD: '0x746a6f9Acb42bcB43C08C829A035DBa7Db9E7385',
        MORPHO_BLUE_VIEW: '0xa3b8b400a2eFF0314fa9605E778692bd4Bd9f880',
        DFS_SAFE_FACTORY: '0xeEdfce96C2D257a4c67b711998Bb65E32E288f66',
    },
    base: {
        PROXY_REGISTRY: '0x425fA97285965E01Cc5F951B62A51F6CDEA5cc0d',
        REGISTRY_ADDR: '0x347FB634271F666353F23A3362f3935D96F97476',
        OWNER_ACC: '0xBaBe2409dBD359453E5292d684fF324A638801bF',
        WETH_ADDRESS: '0x4200000000000000000000000000000000000006',
        DAI_ADDRESS: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb',
        USDC_ADDR: '0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA',
        EXCHANGE_OWNER_ADDR: '0xC4D4b4F2Df76f9952E6e0Dc79861582A5b7269c3',
        WRAPPER_EXCHANGE_REGISTRY: '0x8586feA43C071437c33BA93CD5c67A13A256fB61',
        PROXY_AUTH_ADDR: '0xD34BBE7398F7F08952b033bbaF2D2xC84231dCEdc',
        AAVE_MARKET: '0xe20fCBdBfFC4Dd138cE8b2E6FBb6CB49777ad64D',
        SubProxy: '0xDC9441c4085B9B302506d64330e178E3C4890C87',
        UNISWAP_V3_WRAPPER: '0x7BB064C93Ff2bE41eAc861DAcC9896e4CE82386d',
        AAVE_V3_VIEW: '0x125b8b832BD7F2EBD77Eef148A6319AdE751C44b',
        AAVE_SUB_PROXY: '',
        AVG_GAS_PRICE: 0.001,
        TOKEN_GROUP_REGISTRY: '0xa898078f369A78CE6b8023715e8f6d2Ad7d2719f',
        ETH_ADDR: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
        ZRX_ALLOWLIST_ADDR: '0x169D6E128238ebabF86032Ae9da65938eaD7F69e',
        ZRX_ALLOWLIST_OWNER: '',
        ADMIN_VAULT: '0xD8E67968d8a0df4beCf2D50daE1e34d4d80C701C',
        ADMIN_ACC: '0xF8EC1967A719027A95883a89579e7A77699899e4',
        AAVE_V3_POOL_DATA_PROVIDER: '0x2d8A3C5677189723C4cB8873CfC9C8976FDF38Ac',
        EXCHANGE_AGGREGATOR_REGISTRY_ADDR: '0x1d08eDc77Ab432eaA2a5175f929563e3490974b4',
        SUB_STORAGE_ADDR: '0x44e98bB58d725F2eF93a195F518b335dCB784c78',
        STRATEGY_STORAGE_ADDR: '0x3Ca96CebC7779Ee86685c67c999d0f03158Ee9cA',
        BUNDLE_STORAGE_ADDR: '0x6AB90ff536f0E2a880DbCdef1bB665C2acC0eDdC',
        TX_SAVER_FEE_RECEIVER: '0x0eD7f3223266Ca1694F85C23aBe06E614Af3A479',
        ZEROX_WRAPPER: '0x41ae874d27aF0C1F7B8f6ED17327CfEE4503dc7F',
        STRATEGY_EXECUTOR_ADDR: '0x0e778A2e5c9A2Cc75C5b38d6347284B8836E65D6',
        FEE_RECIPIENT_ADDR: '0xEDFc68e2874B0AFc0963e18AE4D68522aEc7f97D',
        REFILL_CALLER: '0xBefc466abe547B1785f382883833330a47C573f7',
        MORPHO_BLUE_VIEW: '0x53c0E962bd0AC53928ca04703238b2ec2894195B',
        FLUID_VAULT_T1_RESOLVER_ADDR: '0x79B3102173EB84E6BCa182C7440AfCa5A41aBcF8',
        MIDNIGHT_ADDRESS: '0xAdedD8ab6dE832766Fedf0FaC4992E5C4D3EA18A',
        INSTADAPP_INDEX: '0x6CE3e607C808b4f4C26B7F6aDAeB619e49CAbb25',
        INSTADAPP_CONNECTORS_V2: '0x127d8cD0E2b2E0366D522DeA53A787bfE9002C14',
        SUMMERFI_FACTORY: '0x881CD31218f45a75F8ad543A3e1Af087f3986Ae0',
        SUMMERFI_GUARD: '0x83c8BFfD11913f0e94C1C0B615fC2Fdb1B17A27e',
        DFS_SAFE_FACTORY: '0x3590d2be7f7a604a0496b00ded525eb8ae27ab5d',
    },
    linea: {
        REGISTRY_ADDR: '0x09fBeC68D216667C3262211D2E5609578951dCE0',
        OWNER_ACC: '0x7a7f071B6Fb232181a5f951EccB4D1843Dc9085F',
        WETH_ADDRESS: '0xe5D7C2a44FfDDf6b295A15c148167daaAf5Cf34f',
        DAI_ADDRESS: '0x4AF15ec2A0BD43Db75dd04E62FAA3B8EF36b00d5',
        USDC_ADDR: '0x176211869cA2b568f2A7D4EE941E073a821EE1ff',
        WRAPPER_EXCHANGE_REGISTRY: '0xFdfeA6469c537b19A334726E01621810bc49B929',
        FEE_RECEIVER: '0x2226836ec16ff5974dfd8df740cd461b42faffd5',
        FEE_RECIPIENT_ADDR: '0x2226836ec16ff5974dfd8df740cd461b42faffd5',
        TOKEN_GROUP_REGISTRY: '0xe40178a2f521fddf0410d87ae853adf04500502f',
        AAVE_MARKET: '0x89502c3731F69DDC95B65753708A07F8Cd0373F4',
        AAVE_V3_VIEW: '0x5b0b7e38c2a8e46cfae13c360bc5927570beee94',
        ETH_ADDR: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
        ADMIN_VAULT: '0x71a9ef13c960c2f1dd17962d3592a5bcdfad6de0',
        ADMIN_ACC: '0x6271D249271A9bc9E0285D9865c74a812cEF57b0',
        EXCHANGE_AGGREGATOR_REGISTRY_ADDR: '0x6Dc6C0e38fBd066b89Ba7E6f711B4288246891b3',
        AVG_GAS_PRICE: 0.001,
        ZEROX_WRAPPER: '0x6F53fa9e7d1323d24515a51AB72Da3cf1E9883Bc',
        DFS_SAFE_FACTORY: '0x95a8665Ba58aa13A58c60B0803572772cda153dB',
    },
    plasma: {
        REGISTRY_ADDR: '0x44e98bB58d725F2eF93a195F518b335dCB784c78',
        OWNER_ACC: '0x13fa3D42C09E5E15153F08bb90A79A3Bd63E289D',
        WETH_ADDRESS: '0x9895D81bB462A195b4922ED7De0e3ACD007c32CB', // Real Wrapped ETH on Plasma, this is NOT wrapped native coin, for that, use WXPL_ADDRESS
        WXPL_ADDRESS: '0x6100E367285b01F48D07953803A2d8dCA5D19873', // WXPL on Plasma. This is WETH inside DFS contracts
        DAI_ADDRESS: '', // No deployment on Plasma
        USDC_ADDR: '', // No deployment on Plasma
        WRAPPER_EXCHANGE_REGISTRY: '0xEd4e245364B2Bf3783417F8dFed1260Ca3F50eed',
        FEE_RECEIVER: '0x4C0607dAD18c0DE19f6d7b25c0B0f1990818e9d7',
        FEE_RECIPIENT_ADDR: '0x4C0607dAD18c0DE19f6d7b25c0B0f1990818e9d7',
        TOKEN_GROUP_REGISTRY: '0x09fBeC68D216667C3262211D2E5609578951dCE0',
        AAVE_MARKET: '0x061D8e131F26512348ee5FA42e2DF1bA9d6505E9',
        AAVE_V3_VIEW: '0xD8E67968d8a0df4beCf2D50daE1e34d4d80C701C',
        ETH_ADDR: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
        ADMIN_VAULT: '0x6AB90ff536f0E2a880DbCdef1bB665C2acC0eDdC',
        ADMIN_ACC: '0x7CF4F485e3a7fDa831e0579465881C51F3912A28',
        EXCHANGE_AGGREGATOR_REGISTRY_ADDR: '0x1d2Fa7dAcC660A9124c3685EE8a6E699d10409Eb',
        AVG_GAS_PRICE: 0.001,
        ZEROX_WRAPPER: '0x581DcDC6329cD07356d1b0F8C8B8BD2ED9CbF544',
        USDT0_ADDR: '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb',
        AAVE_V3_POOL_DATA_PROVIDER: '0xf2D6E38B407e31E7E7e4a16E6769728b76c7419F',
        DFS_SAFE_FACTORY: '0xdf92F1c22A4E114919B14bdb274071d5a55E3E58',
    },
    avalanche: {
        REGISTRY_ADDR: '0x3f45907861127fE6Ac657ff56e860026Fb7e16d1',
        OWNER_ACC: '0x86B02769CBC4368463E86c1614C21eF08203bbE2',
        WETH_ADDRESS: '0x49D5c2BdFfac6CE2BFdB6640F4F80f226bc10bAB', // Real Wrapped ETH.e on Avalanche, this is NOT wrapped native coin, for that, use WAVAX_ADDRESS
        WAVAX_ADDRESS: '0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7', // WAVAX on Avalanche. This is WETH inside DFS contracts
        DAI_ADDRESS: '0xd586E7F844cEa2F87f50152665BCbc2C279D8d70', // DAI.e
        USDC_ADDR: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E',
        AAVE_MARKET: '0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb',
        ETH_ADDR: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
        ADMIN_VAULT: '0x2dB1d447302E58b79E1fA1ECbb73958AD1C15c8C',
        ADMIN_ACC: '0xcEd18C818b818ee9Cd2501C9D6143EBeD3375f73',
        AAVE_V3_POOL_DATA_PROVIDER: '0x243Aa95cAC2a25651eda86e80bEe66114413c43b',
        DFS_SAFE_FACTORY: '0x6Dd88E79C6aBd605cF4edF4Dc939E9C0E4005b17',
    },
};

const REGISTRY_ADDR = '0x287778F121F134C66212FB16c9b53eC991D32f5b';
require('dotenv-safe').config();

const nullAddress = '0x0000000000000000000000000000000000000000';
const WETH_ADDRESS = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
const EETH_ADDR = '0x35fA164735182de50811E8e2E824cFb9B6118ac2';
const ETHER_FI_LIQUIDITY_POOL = '0x308861A430be4cce5502d0A12724771Fc6DaF216';
const KYBER_WRAPPER = '0x71C8dc1d6315a48850E88530d18d3a97505d2065';
const UNISWAP_WRAPPER = '0x6cb48F0525997c2C1594c89e0Ca74716C99E3d54';
const OASIS_WRAPPER = '0x2aD7D86C56b7a09742213e1e649C727cB4991A54';
const ETH_ADDR = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';
const BTC_ADDR = '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB';
const DAI_ADDR = '0x6b175474e89094c44da98b954eedeac495271d0f';
const USDC_ADDR = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const RAI_ADDR = '0x03ab458634910AaD20eF5f1C8ee96F1D6ac54919';
const BAL_ADDR = '0xba100000625a3754423978a60c9317c58a424e3D';
const LOGGER_ADDR = '0xcE7a977Cac4a481bc84AC06b2Da0df614e621cf3';
const UNIV3ROUTER_ADDR = '0xE592427A0AEce92De3Edee1F18E0157C05861564';
const UNIV3POSITIONMANAGER_ADDR = '0xC36442b4a4522E871399CD717aBDD847Ab11FE88';
const AAVE_MARKET = '0xB53C1a33016B2DC2fF3653530bfF1848a515c8c5';
const YEARN_REGISTRY_ADDRESS = '0x50c1a2eA0a861A967D9d0FFE2AE4012c2E053804';
const STETH_ADDRESS = '0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84';
const WSTETH_ADDRESS = '0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0';
const A_WSETH_TOKEN_ADDR = '0x0B925eD163218f6662a35e0f0371Ac234f9E9371';
const UNIV2_ROUTER_ADDRESS = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D';
const FEED_REGISTRY_ADDRESS = '0x47Fb2585D2C56Fe188D0E6ec628a38b74fCeeeDf';
const USD_DENOMINATION = '0x0000000000000000000000000000000000000348';
const BLUSD_ADDR = '0xB9D7DdDca9a4AC480991865EfEf82E01273F79C3';
const BOND_NFT_ADDR = '0xa8384862219188a8f03c144953Cf21fc124029Ee';

const AAVE_V2_MARKET_ADDR = '0xB53C1a33016B2DC2fF3653530bfF1848a515c8c5';

// optimism aave V3
const AAVE_MARKET_OPTIMISM = '0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb';

// Dfs sdk won't accept 0x0 and we need some rand addr for testing
const placeHolderAddr = '0x0000000000000000000000000000000000000001';
const AUNI_ADDR = '0xb9d7cb55f463405cdfbe4e90a6d2df01c2b92bf1';
const AWETH_ADDR = '0x030ba81f1c18d280636f32af80b9aad02cf0854e';
const AWBTC_ADDR = '0x9ff58f4ffb29fa2266ab25e75e2a8b3503311656';
const ALINK_ADDR = '0xa06bc25b5805d5f8d82847d191cb4af5a3e873e0';
const ADAI_ADDR = '0x028171bca77440897b824ca71d1c56cac55b68a3';
const UNI_ADDR = '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984';
const LINK_ADDR = '0x514910771af9ca656af840dff83e8264ecf986ca';
const WBTC_ADDR = '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599';
const LUSD_ADDR = '0x5f98805A4E8be255a32880FDeC7F6728C6568bA0';
const BOLD_ADDR = '0x6440f144b7e50D6a8439336510312d2F54beB01D';

const USDT_ADDR = '0xdac17f958d2ee523a2206206994597c13d831ec7';
const BUSD_ADDR = '0x4fabb145d64652a948d72533023f6e7a623c7c53';

const OWNER_ACC = '0xBc841B0dE0b93205e912CFBBd1D0c160A1ec6F00';
const ADMIN_ACC = '0x25eFA336886C74eA8E282ac466BdCd0199f85BB9';

const rariDaiFundManager = '0xB465BAF04C087Ce3ed1C266F96CA43f4847D9635';
const rdptAddress = '0x0833cfcb11A5ba89FbAF73a407831c98aD2D7648';

const rariUsdcFundManager = '0xC6BF8C8A55f77686720E0a88e2Fd1fEEF58ddf4a';
const rsptAddress = '0x016bf078ABcaCB987f0589a6d3BEAdD4316922B0';

const MAX_UINT = '115792089237316195423570985008687907853269984665640564039457584007913129639935';
const MAX_UINT128 = '340282366920938463463374607431768211455';

const BALANCER_VAULT_ADDR = '0xBA12222222228d8Ba445958a75a0704d566BF2C8';

const dydxTokens = ['WETH', 'USDC', 'DAI'];

let network = hre.network.config.name;

const setNetwork = (networkName) => {
    network = networkName;
};

const isNetworkFork = () => hre.network.name === 'fork';

const chainIds = {
    mainnet: 1,
    optimism: 10,
    arbitrum: 42161,
    base: 8453,
    linea: 59144,
    plasma: 9745,
    avalanche: 43114,
};

const AAVE_FL_FEE = 0.09; // TODO: can we fetch this dynamically
const AAVE_V3_FL_FEE = 0.05;
const MIN_VAULT_DAI_AMOUNT = '45010'; // TODO: can we fetch this dynamically
const MIN_VAULT_RAI_AMOUNT = '3000'; // TODO: can we fetch this dynamically

const getSparkFLFee = async () => {
    console.log(network, addrs[network].SPARK_MARKET);
    return hre.ethers
        .getContractAt('IPoolAddressesProvider', addrs[network].SPARK_MARKET)
        .then((addressProvider) => addressProvider.getPool())
        .then((poolAddr) => hre.ethers.getContractAt('IPoolV3', poolAddr))
        .then((pool) => pool.FLASHLOAN_PREMIUM_TOTAL());
};

const AVG_GAS_PRICE = 100; // gwei

const standardAmounts = {
    ETH: '4',
    WETH: '4',
    AAVE: '15',
    BAT: '8000',
    USDC: '8000',
    UNI: '100',
    SUSD: '8000',
    BUSD: '8000',
    SNX: '200',
    REP: '150',
    REN: '2000',
    MKR: '3',
    ENJ: '2000',
    DAI: '8000',
    WBTC: '0.15',
    RENBTC: '0.08',
    ZRX: '4000',
    KNC: '2000',
    MANA: '4000',
    PAXUSD: '8000',
    COMP: '10',
    LRC: '6000',
    LINK: '140',
    USDT: '4000',
    TUSD: '4000',
    BAL: '100',
    GUSD: '4000',
    YFI: '0.1',
};

const coinGeckoHelper = {
    GNO: 'gnosis',
    rETH: 'rocket-pool-eth',
    STETH: 'staked-ether',
    CRV: 'curve-dao-token',
    ETH: 'ethereum',
    WETH: 'weth',
    AAVE: 'aave',
    BAT: 'basic-attention-token',
    USDC: 'usd-coin',
    UNI: 'uniswap',
    SUSD: 'nusd',
    BUSD: 'binance-usd',
    SNX: 'havven',
    REP: 'augur',
    REN: 'republic-protocol',
    MKR: 'maker',
    ENJ: 'enjincoin',
    DAI: 'dai',
    WBTC: 'wrapped-bitcoin',
    RENBTC: 'renbtc',
    ZRX: '0x',
    KNCL: 'kyber-network',
    MANA: 'decentraland',
    PAXUSD: 'paxos-standard',
    USDP: 'paxos-standard',
    COMP: 'compound-governance-token',
    LRC: 'loopring',
    LINK: 'chainlink',
    USDT: 'tether',
    TUSD: 'true-usd',
    BAL: 'balancer',
    GUSD: 'gemini-dollar',
    YFI: 'yearn-finance',
    LUSD: 'liquity-usd',
    LQTY: 'liquity',
    TORN: 'tornado-cash',
    mUSD: 'musd',
    imUSD: 'imusd',
    RAI: 'rai',
    MATIC: 'matic-network',
    SUSHI: 'sushi',
    bLUSD: 'boosted-lusd',
    wstETH: 'wrapped-steth',
    stETH: 'steth',
    GMX: 'gmx',
    ARB: 'arbitrum',
    frxETH: 'frax-ether',
    sfrxETH: 'staked-frax-ether',
    tBTC: 'tbtc',
    crvUSD: 'crvusd',
    sUSDe: 'ethena-staked-usde',
    OP: 'optimism',
    cbETH: 'cb-eth',
    FRAX: 'frax',
    GHO: 'gho',
    sUSDS: 'sUSDS',
};

const BN2Float = hre.ethers.utils.formatUnits;

const Float2BN = hre.ethers.utils.parseUnits;

const getOwnerAddr = () => addrs[network].OWNER_ACC;

const getAdminAddr = () => addrs[network].ADMIN_ACC;

async function findBalancesSlot(tokenAddress) {
    const slotObj = storageSlots[tokenAddress];
    if (slotObj) {
        return { isVyper: slotObj.isVyper, num: slotObj.num };
    }

    const encode = (types, values) => hre.ethers.utils.defaultAbiCoder.encode(types, values);
    const account = hre.ethers.constants.AddressZero;
    const probeA = encode(['uint'], [1]);
    const probeB = encode(['uint'], [2]);
    const token = await hre.ethers.getContractAt(
        'contracts/interfaces/token/IERC20.sol:IERC20',
        tokenAddress,
    );
    let setStorageMethod;
    if (hre.network.config.isAnvil) {
        setStorageMethod = 'anvil_setStorageAt';
    } else if (hre.network.config.type === 'tenderly') {
        setStorageMethod = 'tenderly_setStorageAt';
    } else {
        setStorageMethod = 'hardhat_setStorageAt';
    }

    for (let i = 0; i < 100; i++) {
        {
            let probedSlot = hre.ethers.utils.keccak256(encode(['address', 'uint'], [account, i]));
            // remove padding for JSON RPC
            while (probedSlot.startsWith('0x0')) {
                probedSlot = `0x${probedSlot.slice(3)}`;
            }
            const prev = await hre.ethers.provider.send('eth_getStorageAt', [
                tokenAddress,
                probedSlot,
                'latest',
            ]);
            // make sure the probe will change the slot value
            const probe = prev === probeA ? probeB : probeA;

            await hre.ethers.provider.send(setStorageMethod, [tokenAddress, probedSlot, probe]);

            const balance = await token.balanceOf(account);
            // reset to previous value
            await hre.ethers.provider.send(setStorageMethod, [tokenAddress, probedSlot, prev]);
            if (balance.eq(hre.ethers.BigNumber.from(probe))) {
                const result = { isVyper: false, num: i };
                storageSlots[tokenAddress] = result;
                // file path needs to be from top level folder
                fs.writeFileSync('test/storageSlots.json', JSON.stringify(storageSlots));
                return result;
            }
        }
        {
            let probedSlot = hre.ethers.utils.keccak256(encode(['uint', 'address'], [i, account]));
            // remove padding for JSON RPC
            while (probedSlot.startsWith('0x0')) {
                probedSlot = `0x${probedSlot.slice(3)}`;
            }
            const prev = await hre.ethers.provider.send('eth_getStorageAt', [
                tokenAddress,
                probedSlot,
                'latest',
            ]);
            // make sure the probe will change the slot value
            const probe = prev === probeA ? probeB : probeA;

            await hre.ethers.provider.send(setStorageMethod, [tokenAddress, probedSlot, probe]);

            const balance = await token.balanceOf(account);
            // reset to previous value
            await hre.ethers.provider.send(setStorageMethod, [tokenAddress, probedSlot, prev]);
            if (balance.eq(hre.ethers.BigNumber.from(probe))) {
                const result = { isVyper: true, num: i };
                storageSlots[tokenAddress] = result;
                // file path needs to be from top level folder
                fs.writeFileSync('test/storageSlots.json', JSON.stringify(storageSlots));
                return result;
            }
        }
    }
    console.log('Balance slot not found');
    return 0;
}

const toBytes32 = (bn) => hre.ethers.utils.hexlify(hre.ethers.utils.zeroPad(bn.toHexString(), 32));

const mineBlock = async () => {
    await hre.ethers.provider.send('evm_mine', []); // Just mines to the next block
};

const timeTravel = async (timeIncrease) => {
    await hre.network.provider.request({
        method: 'evm_increaseTime',
        params: [timeIncrease],
        id: (await hre.ethers.provider.getBlock('latest')).timestamp,
    });

    await mineBlock();
};

const setStorageAt = async (address, index, value) => {
    let prefix = 'hardhat';

    if (hre.network.config.type === 'tenderly') {
        prefix = 'tenderly';
    }

    const paddedIndex = hre.ethers.utils.hexZeroPad(index, 32);

    await hre.ethers.provider.send(`${prefix}_setStorageAt`, [address, paddedIndex, value]);
    await hre.ethers.provider.send('evm_mine', []); // Just mines to the next block
};

const setBalance = async (tokenAddr, userAddr, value) => {
    try {
        let tokenContract = await hre.ethers.getContractAt('IProxyERC20', tokenAddr);
        const newTokenAddr = await tokenContract.callStatic.target();

        tokenContract = await hre.ethers.getContractAt('IProxyERC20', newTokenAddr);
        const tokenState = await tokenContract.callStatic.tokenState();
        tokenAddr = tokenState;
    } catch (error) {
        // ignore error
    }
    const slotInfo = await findBalancesSlot(tokenAddr);
    let index;
    if (slotInfo.isVyper) {
        index = hre.ethers.utils.solidityKeccak256(
            ['uint256', 'uint256'],
            [slotInfo.num, userAddr], // key, slot
        );
    } else {
        index = hre.ethers.utils.solidityKeccak256(
            ['uint256', 'uint256'],
            [userAddr, slotInfo.num], // key, slot
        );
    }
    while (index.startsWith('0x0')) {
        index = `0x${index.slice(3)}`;
    }

    await setStorageAt(tokenAddr, index.toString(), toBytes32(value).toString());
};

let cachedTokenPrices = {};
const getLocalTokenPrice = (tokenSymbol) => {
    const cachedPrice = cachedTokenPrices[tokenSymbol];
    if (cachedPrice) return cachedPrice;

    const data = JSON.parse(fs.readFileSync('test/prices.json', 'utf8'));
    const tokenNames = Object.keys(data);
    for (let i = 0; i < tokenNames.length; i++) {
        if (tokenNames[i] === coinGeckoHelper[tokenSymbol]) {
            const tokenPrice = data[tokenNames[i]].usd;
            return tokenPrice;
        }
    }
    return 0;
};
const getTokenHelperContract = async () => {
    const contractName = chainIds[network] === 1 ? 'TokenPriceHelper' : 'TokenPriceHelperL2';
    console.log(`Deploying ${contractName}`);
    const tokenPriceHelperFactory = await hre.ethers.getContractFactory(contractName);
    const tokenHelper = await tokenPriceHelperFactory.deploy();
    await tokenHelper.deployed();
    return tokenHelper;
};
const fetchAmountInUSDPrice = async (tokenSymbol, amountUSD) => {
    const { decimals, address } = getAssetInfo(tokenSymbol, chainIds[network]);
    const tokenHelper = await getTokenHelperContract();

    const tokenPriceInUSD = await tokenHelper.getPriceInUSD(address);
    const tokenPriceInUSDFormatted = tokenPriceInUSD / 10 ** 8;

    const numOfTokens = (amountUSD / tokenPriceInUSDFormatted).toFixed(decimals);

    return hre.ethers.utils.parseUnits(numOfTokens, decimals);
};
const fetchAmountInUSDPriceByAddress = async (address, decimals, amountUSD) => {
    const tokenHelper = await getTokenHelperContract();

    const tokenPriceInUSD = await tokenHelper.getPriceInUSD(address);
    const tokenPriceInUSDFormatted = tokenPriceInUSD / 10 ** 8;

    const numOfTokens = (amountUSD / tokenPriceInUSDFormatted).toFixed(decimals);

    return hre.ethers.utils.parseUnits(numOfTokens, decimals);
};

const fetchTokenPriceInUSD = async (tokenSymbol) => {
    const { address } = getAssetInfo(tokenSymbol, chainIds[network]);
    const tokenHelper = await getTokenHelperContract();
    const tokenPriceInUSD = await tokenHelper.getPriceInUSD(address);
    return tokenPriceInUSD;
};

// TODO: remove once we replace it with fetchAmountInUSDPrice
const fetchAmountinUSDPrice = (tokenSymbol, amountUSD) => {
    const { decimals } = getAssetInfo(tokenSymbol);
    const tokenPrice = getLocalTokenPrice(tokenSymbol);
    return (amountUSD / tokenPrice).toFixed(decimals);
};

const fetchStandardAmounts = async () => standardAmounts;

const impersonateAccount = async (account) => {
    await hre.network.provider.request({
        method: hre.network.config.isAnvil
            ? 'anvil_impersonateAccount'
            : 'hardhat_impersonateAccount',
        params: [account],
    });
};

const stopImpersonatingAccount = async (account) => {
    await hre.network.provider.request({
        method: hre.network.config.isAnvil
            ? 'anvil_stopImpersonatingAccount'
            : 'hardhat_stopImpersonatingAccount',
        params: [account],
    });
};

const getNameId = (name) => {
    const hash = hre.ethers.utils.keccak256(hre.ethers.utils.toUtf8Bytes(name));

    return hash.substr(0, 10);
};

const getAddrFromRegistry = async (name) => {
    const regAddr = addrs[network].REGISTRY_ADDR;
    const registryInstance = await hre.ethers.getContractFactory('DFSRegistry');
    const registry = registryInstance.attach(regAddr);

    // TODO: Write in registry later
    // if (name === 'SubProxy') {
    //     return addrs[network].SubProxy;
    // }
    const addr = await registry.getAddr(getNameId(name));
    if (addr !== nullAddress) return addr;

    // core contracts which were removed from the DFSRegistry, others use their constant addresses
    const notInRegistry = {
        StrategyStorage: addrs[network].STRATEGY_STORAGE_ADDR,
        BundleStorage: addrs[network].BUNDLE_STORAGE_ADDR,
        SubStorage: addrs[network].SUB_STORAGE_ADDR,
    };
    return notInRegistry[name] || addr;
};

// Fund an account on the active test fork, including freshly generated signing wallets.
const setNativeBalance = async (account, amount) => {
    const value = hre.ethers.utils.hexValue(amount);
    if (hre.network.config.type === 'tenderly') {
        return hre.network.provider.send('tenderly_setBalance', [[account], value]);
    }
    return hre.network.provider.send('hardhat_setBalance', [account, value]);
};

// Use the network's deployed contracts for entries that have yet to be registered on-chain.
const ensureForkRegistryEntries = async (names) => {
    const deployments = JSON.parse(fs.readFileSync(`addresses/${network}.json`, 'utf8'));
    const registry = await hre.ethers.getContractAt('DFSRegistry', addrs[network].REGISTRY_ADDR);
    const owner = getOwnerAddr();
    const missing = [];
    for (const name of names) {
        if ((await registry.getAddr(getNameId(name))) === nullAddress) {
            const entry = deployments.find((d) => d.name === name);
            if (!entry || (await hre.ethers.provider.getCode(entry.address)) === '0x') {
                throw new Error(`Missing ${network} deployment for ${name}`);
            }
            missing.push(entry);
        }
    }
    if (!missing.length) return;

    await setNativeBalance(owner, hre.ethers.utils.parseEther('10'));
    const impersonate = hre.network.config.type !== 'tenderly';
    if (impersonate) await impersonateAccount(owner);
    try {
        const ownedRegistry = registry.connect(hre.ethers.provider.getSigner(owner));
        for (const { id, address, changeTime } of missing) {
            await (await ownedRegistry.addNewContract(id, address, changeTime)).wait();
        }
    } finally {
        if (impersonate) await stopImpersonatingAccount(owner);
    }
};

const getProxyWithSigner = async (signer, addr) => {
    const proxyRegistry = await hre.ethers.getContractAt(
        'IDSProxyRegistry',
        addrs[network].PROXY_REGISTRY,
    );

    let proxyAddr = await proxyRegistry.proxies(addr);

    if (proxyAddr === nullAddress) {
        await proxyRegistry.build(addr);
        proxyAddr = await proxyRegistry.proxies(addr);
    }

    const dsProxy = await hre.ethers.getContractAt('IDSProxy', proxyAddr, signer);

    return dsProxy;
};

const createDsaProxy = async (acc) => {
    const version = 2;
    const instaIndex = await hre.ethers.getContractAt(
        'IInstaIndex',
        addrs[network].INSTADAPP_INDEX,
    );
    let receipt = await instaIndex.build(acc, version, hre.ethers.constants.AddressZero);
    receipt = await receipt.wait();

    const abiCoder = new hre.ethers.utils.AbiCoder();
    const [dsaProxyAddr] = abiCoder.decode(['address'], receipt.events.reverse()[0].topics[2]);
    const contractName = 'IInstaAccountV2';
    const dsaProxy = await hre.ethers.getContractAt(contractName, dsaProxyAddr);
    return dsaProxy;
};

const createSFProxy = async (acc) => {
    const sfProxyFactory = await hre.ethers.getContractAt(
        'IAccountFactory',
        addrs[network].SUMMERFI_FACTORY,
    );

    let receipt = await sfProxyFactory['createAccount(address)'](acc);
    receipt = await receipt.wait();

    const abiCoder = new hre.ethers.utils.AbiCoder();
    const [accountAddr] = abiCoder.decode(['address'], receipt.logs[0].topics[1]);

    const account = await hre.ethers.getContractAt('IAccountImplementation', accountAddr);

    console.log(`Summerfi proxy created ${accountAddr}`);

    return account;
};

const whitelistContractForSFProxy = async (contractAddr, whitelist = true) => {
    const guardAddr = addrs[network].SUMMERFI_GUARD;
    const accountGuard = await hre.ethers.getContractAt('IAccountGuard', guardAddr);
    const guardOwner = await accountGuard.owner();

    await sendEther((await hre.ethers.getSigners())[0], guardOwner, '1');
    await impersonateAccount(guardOwner);

    const signer = await hre.ethers.provider.getSigner(guardOwner);
    const accountGuardWithSigner = accountGuard.connect(signer);

    await accountGuardWithSigner.setWhitelist(contractAddr, whitelist);

    const isWhitelisted = await accountGuard.isWhitelisted(contractAddr);
    expect(isWhitelisted).to.be.equal(whitelist);

    await stopImpersonatingAccount(guardOwner);
};

const getProxy = async (acc, isSafe = false) => {
    if (isSafe === true) {
        const safeAddr = await createSafe(acc);
        const safe = await hre.ethers.getContractAt('ISafe', safeAddr);

        console.log(`Safe created ${safeAddr}`);

        return safe;
    }

    // Else create DS Proxy
    const proxyRegistry = await hre.ethers.getContractAt(
        'IDSProxyRegistry',
        addrs[network].PROXY_REGISTRY,
    );
    let proxyAddr = await proxyRegistry.proxies(acc);

    if (proxyAddr === nullAddress) {
        await proxyRegistry.build(acc);
        proxyAddr = await proxyRegistry.proxies(acc);
    }

    const dsProxy = await hre.ethers.getContractAt('IDSProxy', proxyAddr);

    return dsProxy;
};

const sendEther = async (signer, toAddress, amount) => {
    const valueAmount = hre.ethers.utils.parseUnits(amount, 18);
    await signer.sendTransaction({
        to: toAddress,
        value: valueAmount,
    });
};

const redeploy = async (name, isFork = false, ...args) => {
    const regAddr = addrs[network].REGISTRY_ADDR;
    if (!isFork) {
        const setBalanceMethod = hre.network.config.isAnvil
            ? 'anvil_setBalance'
            : 'hardhat_setBalance';
        await hre.network.provider.send(setBalanceMethod, [
            getOwnerAddr(),
            '0xC9F2C9CD04674EDEA40000000',
        ]);

        const setNextBlockBaseFeeMethod = hre.network.config.isAnvil
            ? 'anvil_setNextBlockBaseFeePerGas'
            : 'hardhat_setNextBlockBaseFeePerGas';
        await hre.network.provider.send(setNextBlockBaseFeeMethod, [
            '0x1', // 1 wei
        ]);

        await impersonateAccount(getOwnerAddr());

        const ethSender = (await hre.ethers.getSigners())[0];
        await sendEther(ethSender, getOwnerAddr(), '100');
    }

    const signer = await hre.ethers.provider.getSigner(getOwnerAddr());
    const registryInstance = await hre.ethers.getContractFactory(
        'contracts/core/DFSRegistry.sol:DFSRegistry',
        signer,
    );
    let registry = await registryInstance.attach(regAddr);

    registry = registry.connect(signer);
    const c = await deployAsOwner(name, signer, ...args);

    if (name === 'StrategyExecutor' || name === 'StrategyExecutorL2') {
        name = 'StrategyExecutorID';
    }
    if (name === 'KyberInputScalingHelperL2' && network !== 'mainnet') {
        name = 'KyberInputScalingHelper';
    }

    const id = getNameId(name);

    console.log(name, id);

    if (!(await registry.isRegistered(id))) {
        await registry.addNewContract(id, c.address, 0, { gasLimit: 2000000 });
    } else {
        await registry.startContractChange(id, c.address, { gasLimit: 2000000 });

        const entryData = await registry.entries(id);

        if (parseInt(entryData.waitPeriod, 10) > 0) {
            await timeTravel(parseInt(entryData.waitPeriod, 10) + 10);
        }

        await registry.approveContractChange(id, { gasLimit: 2000000 });
    }

    // for strategy deployment set open to public for easier testing
    if (name === 'StrategyStorage' || name === 'BundleStorage') {
        const storageContract = c.connect(signer);
        await storageContract.changeEditPermission(true);
    }

    if (!isFork) {
        await stopImpersonatingAccount(getOwnerAddr());
    }

    return c;
};

const approveContractInRegistry = async (name, regAddr = addrs[network].REGISTRY_ADDR) => {
    const signer = await hre.ethers.provider.getSigner(getOwnerAddr());
    const registryInstance = await hre.ethers.getContractFactory(
        'contracts/core/DFSRegistry.sol:DFSRegistry',
        signer,
    );
    let registry = await registryInstance.attach(regAddr);

    registry = registry.connect(signer);

    const id = getNameId(name);

    const entryData = await registry.entries(id);

    if (entryData.inContractChange) {
        if (parseInt(entryData.waitPeriod, 10) > 0) {
            await timeTravel(parseInt(entryData.waitPeriod, 10) + 10);
        }

        await registry.approveContractChange(id, { gasLimit: 2000000 });
    } else {
        console.log(`Contract ${name} not in change`);
    }
};

const getContractFromRegistry = async (name, isFork = false, ...args) => {
    const contractAddr = await getAddrFromRegistry(name);
    if (contractAddr !== nullAddress) return hre.ethers.getContractAt(name, contractAddr);
    return redeploy(name, isFork, ...args);
};

const setCode = async (addr, code) => {
    const setCodeMethod = hre.network.config.isAnvil ? 'anvil_setCode' : 'hardhat_setCode';
    await hre.network.provider.send(isNetworkFork() ? 'tenderly_setCode' : setCodeMethod, [
        addr,
        code,
    ]);
};

const setContractAt = async ({ name, address, args = [] }) => {
    const contract = await deployContract(name, ...args);

    const deployedBytecode = await hre.network.provider.request({
        method: 'eth_getCode',
        params: [contract.address],
    });

    await setCode(address, deployedBytecode);

    return hre.ethers.getContractAt(name, address);
};

const redeployCore = async (isL2 = false) => {
    const strategyStorageBytecode =
        require('../../artifacts/contracts/core/strategy/StrategyStorage.sol/StrategyStorage.json').deployedBytecode;
    const subStorageBytecode =
        require('../../artifacts/contracts/core/strategy/SubStorage.sol/SubStorage.json').deployedBytecode;
    const subStorageBytecodeL2 =
        require('../../artifacts/contracts/core/l2/SubStorageL2.sol/SubStorageL2.json').deployedBytecode;
    const bundleStorageBytecode =
        require('../../artifacts/contracts/core/strategy/BundleStorage.sol/BundleStorage.json').deployedBytecode;
    const recipeExecutorBytecode =
        require('../../artifacts/contracts/core/RecipeExecutor.sol/RecipeExecutor.json').deployedBytecode;
    const proxyAuthBytecode =
        require('../../artifacts/contracts/core/strategy/ProxyAuth.sol/ProxyAuth.json').deployedBytecode;

    const strategyStorageAddr = await getAddrFromRegistry('StrategyStorage');
    await setCode(strategyStorageAddr, strategyStorageBytecode);

    const subStorageAddr = await getAddrFromRegistry('SubStorage');

    if (isL2) await setCode(subStorageAddr, subStorageBytecodeL2);
    else await setCode(subStorageAddr, subStorageBytecode);

    const bundleStorageAddr = await getAddrFromRegistry('BundleStorage');
    await setCode(bundleStorageAddr, bundleStorageBytecode);

    const recipeExecutorAddr = await getAddrFromRegistry('RecipeExecutor');
    await setCode(recipeExecutorAddr, recipeExecutorBytecode);

    await setCode(addrs[network].PROXY_AUTH_ADDR, proxyAuthBytecode);

    await redeploy('SubProxy');

    let strategyExecutorName = 'StrategyExecutor';
    if (isL2) strategyExecutorName = 'StrategyExecutorL2';

    const strategyExecutor = await redeploy(strategyExecutorName);

    return strategyExecutor;
};

const send = async (tokenAddr, to, amount) => {
    const tokenContract = await hre.ethers.getContractAt(erc20Artifact, tokenAddr);

    await tokenContract.transfer(to, amount);
};

const approve = async (tokenAddr, to, signer) => {
    const tokenContract = await hre.ethers.getContractAt(erc20Artifact, tokenAddr);

    const from = signer ? signer.address : tokenContract.signer.address;
    const allowance = await tokenContract.allowance(from, to);

    if (allowance.toString() === '0') {
        if (signer) {
            const tokenContractSigner = tokenContract.connect(signer);
            await tokenContractSigner.approve(to, hre.ethers.constants.MaxUint256, {
                gasLimit: 1000000,
            });
        } else {
            await tokenContract.approve(to, hre.ethers.constants.MaxUint256, { gasLimit: 1000000 });
        }
    }
};

const getAllowance = async (tokenAddr, from, to) => {
    const tokenContract = await hre.ethers.getContractAt(erc20Artifact, tokenAddr);

    const allowance = await tokenContract.allowance(from, to);

    return allowance;
};

const balanceOf = async (tokenAddr, addr) => {
    let balance = '';

    if (tokenAddr.toLowerCase() === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee') {
        balance = await hre.ethers.provider.getBalance(addr);
    } else {
        const tokenContract = await hre.ethers.getContractAt(erc20Artifact, tokenAddr);
        balance = await tokenContract.balanceOf(addr);
    }
    return balance;
};

const getNftOwner = async (nftAddr, tokenId) => {
    const tokenContract = await hre.ethers.getContractAt('IERC721', nftAddr);
    const owner = await tokenContract.ownerOf(tokenId);

    return owner;
};

const balanceOfOnTokenInBlock = async (tokenAddr, addr, block) => {
    const tokenContract = await hre.ethers.getContractAt(erc20Artifact, tokenAddr);
    let balance = '';
    balance = await tokenContract.balanceOf(addr, { blockTag: block });
    return balance;
};

/// @notice formats exchange object and sets mock wrapper balance
const formatMockExchangeObj = async (
    srcTokenInfo,
    destTokenInfo,
    srcAmount,
    wrapper = undefined,
    fillBps = 10000,
) => {
    if (!wrapper) {
        wrapper = await getContractFromRegistry('MockExchangeWrapper');
    }

    const rateDecimals = 18 + destTokenInfo.decimals - srcTokenInfo.decimals;
    const rate = Float2BN(
        (
            getLocalTokenPrice(srcTokenInfo.symbol) / getLocalTokenPrice(destTokenInfo.symbol)
        ).toFixed(rateDecimals),
        rateDecimals,
    );

    const expectedOutput = hre.ethers.constants.MaxInt256;

    await setBalance(destTokenInfo.addresses[chainIds[network]], wrapper.address, expectedOutput);

    return [
        srcTokenInfo.addresses[chainIds[network]],
        destTokenInfo.addresses[chainIds[network]],
        srcAmount,
        0,
        0,
        0,
        nullAddress,
        wrapper.address,
        fillBps === 10000
            ? hre.ethers.utils.defaultAbiCoder.encode(['uint256'], [rate])
            : hre.ethers.utils.defaultAbiCoder.encode(['uint256', 'uint256'], [rate, fillBps]),
        [nullAddress, nullAddress, nullAddress, 0, 0, hre.ethers.utils.toUtf8Bytes('')],
    ];
};

/// @notice formats exchange object and sets mock wrapper balance.
/// Rate is calculated based on USD feeds inside TokenPriceHelper contract.
const formatMockExchangeObjUsdFeed = async (
    srcTokenInfo,
    destTokenInfo,
    srcAmount,
    wrapperContract,
    amountUsedWhenSrcAmountIsPiped = 0,
) => {
    const tokenHelper = await getTokenHelperContract();
    const srcTokenPriceInUSD = await tokenHelper.getPriceInUSD(
        srcTokenInfo.addresses[chainIds[network]],
    );
    const destTokenPriceInUSD = await tokenHelper.getPriceInUSD(
        destTokenInfo.addresses[chainIds[network]],
    );

    const srcTokenPriceInUsdBN = BigNumber.from(srcTokenPriceInUSD);
    const destTokenPriceInUsdBN = BigNumber.from(destTokenPriceInUSD);
    const ten = BigNumber.from(10);
    const destScale = ten.pow(destTokenInfo.decimals);
    const srcScale = ten.pow(srcTokenInfo.decimals);

    const srcAmountIsPiped = srcAmount.toString()[0] === '$';

    const destTokenAmountBN = (srcAmountIsPiped ? amountUsedWhenSrcAmountIsPiped : srcAmount)
        .mul(srcTokenPriceInUsdBN)
        .mul(destScale)
        .div(destTokenPriceInUsdBN)
        .div(srcScale)
        .mul(2);

    await setBalance(
        destTokenInfo.addresses[chainIds[network]],
        wrapperContract.address,
        destTokenAmountBN,
    );

    return [
        srcTokenInfo.addresses[chainIds[network]],
        destTokenInfo.addresses[chainIds[network]],
        srcAmount,
        0,
        0,
        0,
        nullAddress,
        wrapperContract.address,
        hre.ethers.utils.defaultAbiCoder.encode(['uint256'], [0]),
        [nullAddress, nullAddress, nullAddress, 0, 0, hre.ethers.utils.toUtf8Bytes('')],
    ];
};

/// @notice formats exchange object and sets mock wrapper balance.
/// Rate is calculated based on existing prices.
const formatMockExchangeObjUsingExistingPrices = async (
    srcTokenInfo,
    destTokenInfo,
    srcAmount,
    srcPrice,
    destPrice,
    wrapperContract,
    amountUsedWhenSrcAmountIsPiped = 0,
) => {
    const srcTokenPriceInUsdBN = BigNumber.from(srcPrice);
    const destTokenPriceInUsdBN = BigNumber.from(destPrice);
    const ten = BigNumber.from(10);
    const destScale = ten.pow(destTokenInfo.decimals);
    const srcScale = ten.pow(srcTokenInfo.decimals);

    const srcAmountIsPiped = srcAmount.toString()[0] === '$';

    const destTokenAmountBN = (srcAmountIsPiped ? amountUsedWhenSrcAmountIsPiped : srcAmount)
        .mul(srcTokenPriceInUsdBN)
        .mul(destScale)
        .div(destTokenPriceInUsdBN)
        .div(srcScale)
        .mul(2);

    await setBalance(
        destTokenInfo.addresses[chainIds[network]],
        wrapperContract.address,
        destTokenAmountBN,
    );

    return [
        srcTokenInfo.addresses[chainIds[network]],
        destTokenInfo.addresses[chainIds[network]],
        srcAmount,
        0,
        0,
        0,
        nullAddress,
        wrapperContract.address,
        hre.ethers.utils.defaultAbiCoder.encode(['uint256'], [0]),
        [nullAddress, nullAddress, nullAddress, 0, 0, hre.ethers.utils.toUtf8Bytes('')],
    ];
};

const formatExchangeObj = (
    srcAddr,
    destAddr,
    amount,
    wrapper,
    destAmount = 0,
    uniV3fee,
    minPrice = 0,
    dfsFeeDivider = 0,
) => {
    const abiCoder = new hre.ethers.utils.AbiCoder();

    let firstPath = srcAddr;
    let secondPath = destAddr;

    if (srcAddr.toLowerCase() === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee') {
        firstPath = addrs[network].WETH_ADDRESS;
    }

    if (destAddr.toLowerCase() === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee') {
        secondPath = addrs[network].WETH_ADDRESS;
    }

    // quick fix if we use strategy placeholder value
    if (firstPath[0] === '%' || firstPath[0] === '&') {
        firstPath = nullAddress;
        secondPath = nullAddress;
    }

    let path = abiCoder.encode(['address[]'], [[firstPath, secondPath]]);
    if (uniV3fee > 0) {
        if (destAmount > 0) {
            path = hre.ethers.utils.solidityPack(
                ['address', 'uint24', 'address'],
                [secondPath, uniV3fee, firstPath],
            );
        } else {
            path = hre.ethers.utils.solidityPack(
                ['address', 'uint24', 'address'],
                [firstPath, uniV3fee, secondPath],
            );
        }
    }
    return [
        srcAddr,
        destAddr,
        amount,
        destAmount,
        minPrice,
        dfsFeeDivider,
        nullAddress,
        wrapper,
        path,
        [nullAddress, nullAddress, nullAddress, 0, 0, hre.ethers.utils.toUtf8Bytes('')],
    ];
};

let _curveObj;
const curveApiInit = async () => {
    if (!_curveObj) {
        const curveModule = await import('@curvefi/api');
        _curveObj = curveModule.default;
        await _curveObj.init('JsonRpc', { url: process.env.ETHEREUM_NODE }, { chaindId: '1' });
        // Fetch factory pools
        await _curveObj.factory.fetchPools(true);
        await _curveObj.crvUSDFactory.fetchPools(true);
        await _curveObj.EYWAFactory.fetchPools(true);
        await _curveObj.cryptoFactory.fetchPools(true);
        await _curveObj.tricryptoFactory.fetchPools(true);
    }
    return _curveObj;
};

const formatExchangeObjCurve = async (srcAddr, destAddr, amount, wrapper) => {
    const curveObj = await curveApiInit();

    const { route: sdkRoute } = await curveObj.router.getBestRouteAndOutput(
        srcAddr,
        destAddr,
        amount,
    );
    const args = curveObj.router.getArgs(sdkRoute);

    const exchangeData = hre.ethers.utils.defaultAbiCoder.encode(
        ['address[11]', 'uint256[5][5]', 'address[5]'],
        [args._route, args._swapParams, args._pools],
    );
    if (exchangeData.toString().includes('5e74c9036fb86bd7ecdcb084a0673efc32ea31cb')) {
        console.log('sETH used in curve route, may fail');
    }
    if (exchangeData.toString().includes('fe18be6b3bd88a2d2a7f928d00292e7a9963cfc6')) {
        console.log('sBTC used in curve route, may fail');
    }
    if (exchangeData.toString().includes('57Ab1ec28D129707052df4dF418D58a2D46d5f51')) {
        console.log('sUSD used in curve route, may fail');
    }
    return [
        srcAddr,
        destAddr,
        amount,
        0,
        0,
        0,
        nullAddress,
        wrapper,
        exchangeData,
        [nullAddress, nullAddress, nullAddress, 0, 0, hre.ethers.utils.toUtf8Bytes('')],
    ];
};

// TODO[LiquityV2] remove bold 'boldSrc' and 'boldDest' once deployed. This is only used for temporary testing
const formatExchangeObjSdk = async (
    srcAddr,
    destAddr,
    amount,
    wrapper,
    boldSrc = false,
    boldDest = false,
) => {
    const { AlphaRouter, SwapType } = await import('@uniswap/smart-order-router');
    const { CurrencyAmount, Token, TradeType, Percent } = await import('@uniswap/sdk-core');
    const chainId = chainIds[network];
    const boldInfo = { decimals: 18, symbol: 'Bold', name: 'Bold Stablecoin' };
    const srcTokenInfo = boldSrc ? boldInfo : getAssetInfoByAddress(srcAddr, chainId);
    const srcToken = new Token(
        chainId,
        srcAddr,
        srcTokenInfo.decimals,
        srcTokenInfo.symbol,
        srcTokenInfo.name,
    );
    const destTokenInfo = boldDest ? boldInfo : getAssetInfoByAddress(destAddr, chainId);
    const destToken = new Token(
        chainId,
        destAddr,
        destTokenInfo.decimals,
        destTokenInfo.symbol,
        destTokenInfo.name,
    );
    const swapAmount = CurrencyAmount.fromRawAmount(srcToken, amount.toString());

    const router = new AlphaRouter({ chainId, provider: hre.ethers.provider });
    const { path } = await router
        .route(
            swapAmount,
            destToken,
            TradeType.EXACT_INPUT,
            {
                type: SwapType.SWAP_ROUTER_02,
                slippageTolerance: new Percent(5, 100),
            },
            {
                maxSplits: 0,
            },
        )
        .then(
            ({ methodParameters }) =>
                hre.ethers.utils.defaultAbiCoder.decode(
                    ['(bytes path,address,uint256,uint256)'],
                    `0x${methodParameters.calldata.slice(10)}`,
                )[0],
        );

    console.log({ path });

    return [
        srcAddr,
        destAddr,
        amount,
        0,
        0,
        0,
        nullAddress,
        wrapper,
        path,
        [nullAddress, nullAddress, nullAddress, 0, 0, hre.ethers.utils.toUtf8Bytes('')],
    ];
};

const isEth = (tokenAddr) => {
    if (
        tokenAddr.toLowerCase() === ETH_ADDR.toLowerCase() ||
        tokenAddr.toLowerCase() === addrs[network].WETH_ADDRESS.toLowerCase()
    ) {
        return true;
    }

    return false;
};

const convertToWeth = (tokenAddr) => {
    if (isEth(tokenAddr)) {
        return addrs[network].WETH_ADDRESS;
    }

    return tokenAddr;
};

const getProxyAuth = async (proxyAddr, addrWithAuth) => {
    const dsAuth = await hre.ethers.getContractAt('IDSAuth', proxyAddr);
    const authorityAddr = await dsAuth.authority();
    const dsGuard = await hre.ethers.getContractAt('IDSAuthority', authorityAddr);
    const selector = '0x1cff79cd'; // execute selector

    const hasPermission = await dsGuard.canCall(addrWithAuth, proxyAddr, selector);

    return hasPermission;
};

const setNewExchangeWrapper = async (acc, newAddr, isFork = false) => {
    const ownerAddr = addrs[network].OWNER_ACC;
    if (!isFork) {
        await sendEther(acc, ownerAddr, '1');
        await impersonateAccount(ownerAddr);
    }

    const signer = await hre.ethers.provider.getSigner(ownerAddr);

    const registry = await hre.ethers.getContractAt(
        'contracts/exchangeV3/registries/WrapperExchangeRegistry.sol:WrapperExchangeRegistry',
        addrs[network].WRAPPER_EXCHANGE_REGISTRY,
        signer,
    );
    await registry.addWrapper(newAddr, { gasLimit: 300000 });
    if (!isFork) {
        await stopImpersonatingAccount(ownerAddr);
    }
};

const depositToWeth = async (amount, signer) => {
    const weth = await hre.ethers.getContractAt(
        'contracts/interfaces/token/IWETH.sol:IWETH',
        addrs[network].WETH_ADDRESS,
    );

    if (signer) {
        const wethWithSigner = weth.connect(signer);
        await wethWithSigner.deposit({ value: amount });
    } else {
        await weth.deposit({ value: amount });
    }
};

const expectCloseEq = (expected, actual) => {
    expect(expected).to.be.closeTo(actual, (expected * 1e-6).toFixed(0));
};

const formatExchangeObjForOffchain = (
    srcAddr,
    destAddr,
    amount,
    wrapper,
    exchangeAddr,
    allowanceTarget,
    price,
    protocolFee,
    callData,
) => [
    srcAddr,
    destAddr,
    amount,
    0,
    0,
    0,
    nullAddress,
    wrapper,
    [],
    [wrapper, exchangeAddr, allowanceTarget, price, protocolFee, callData],
];

const addToExchangeAggregatorRegistry = async (acc, newAddr, isFork = false) => {
    const ownerAddr = addrs[network].OWNER_ACC;
    if (!isFork) {
        await sendEther(acc, ownerAddr, '1');
        await impersonateAccount(ownerAddr);
    }
    const signer = hre.ethers.provider.getSigner(ownerAddr);

    const registry = await hre.ethers.getContractAt(
        'contracts/exchangeV3/registries/ExchangeAggregatorRegistry.sol:ExchangeAggregatorRegistry',
        addrs[network].EXCHANGE_AGGREGATOR_REGISTRY_ADDR,
        signer,
    );

    await registry.setExchangeTargetAddr(newAddr, true);

    if (!isFork) {
        await stopImpersonatingAccount(ownerAddr);
    }
};

const getGasUsed = async (receipt) => {
    const parsed = await receipt.wait();

    return parsed.gasUsed.toString();
};

const callDataCost = (calldata) => {
    if (calldata.slice(0, 2) === '0x') {
        calldata = calldata.slice(2);
    }

    let cost = 0;
    for (let i = 0; i < calldata.length / 2; i++) {
        if (calldata.slice(2 * i, 2 * i + 2) === '00') {
            cost += 4;
        } else {
            cost += 16;
        }
    }

    return cost;
};

const calcGasToUSD = (gasUsed, gasPriceInGwei = 0, callData = 0) => {
    if (gasPriceInGwei === 0) {
        gasPriceInGwei = addrs[network].AVG_GAS_PRICE;
    }

    let extraCost = 0;

    if (callData !== 0) {
        const l1GasCost = callDataCost(callData);

        extraCost = (l1GasCost * addrs.mainnet.AVG_GAS_PRICE * 1000000000) / 1e18;

        console.log('L1 gas cost:', extraCost);
    }

    let ethSpent = (gasUsed * gasPriceInGwei * 1000000000) / 1e18;
    ethSpent += extraCost;

    console.log('Eth gas cost: ', ethSpent);

    return (ethSpent * getLocalTokenPrice('WETH')).toFixed(2);
};

const getChainLinkPrice = async (tokenAddr) => {
    const feedRegistry = await hre.ethers.getContractAt('IFeedRegistry', FEED_REGISTRY_ADDRESS);

    const data = await feedRegistry.latestRoundData(tokenAddr, USD_DENOMINATION);

    // const decimals = await feedRegistry.decimals(tokenAddr, USD_DENOMINATION);

    return data.answer.toString();
};

const cacheChainlinkPrice = async (tokenSymbol, tokenAddr) => {
    try {
        if (cachedTokenPrices[tokenSymbol]) return cachedTokenPrices[tokenSymbol];

        if (tokenAddr.toLowerCase() === WBTC_ADDR.toLowerCase()) tokenAddr = BTC_ADDR;

        let wstethMultiplier = '1';
        if (tokenAddr.toLowerCase() === WSTETH_ADDRESS.toLowerCase()) {
            tokenAddr = STETH_ADDRESS;
            wstethMultiplier = BN2Float(
                await hre.ethers.provider.call({
                    to: WSTETH_ADDRESS,
                    data: hre.ethers.utils.id('stEthPerToken()').slice(0, 10),
                }),
            );
        }

        let tokenPrice = BN2Float(await getChainLinkPrice(tokenAddr), 8);
        tokenPrice = (+wstethMultiplier * +tokenPrice).toFixed(2);
        cachedTokenPrices[tokenSymbol] = tokenPrice;

        return tokenPrice;
    } catch (e) {
        console.log(e);
        console.log(`no chainlink feed found ${tokenSymbol} ${tokenAddr}`);
        return undefined;
    }
};

const takeSnapshot = async () =>
    hre.network.provider.request({
        method: 'evm_snapshot',
    });

const revertToSnapshot = async (snapshotId) =>
    hre.network.provider.request({
        method: 'evm_revert',
        params: [snapshotId],
    });

const getWeth = () => addrs[network].WETH_ADDRESS;

const openStrategyAndBundleStorage = async (isFork) => {
    const strategySubAddr = await getAddrFromRegistry('StrategyStorage');
    const bundleSubAddr = await getAddrFromRegistry('BundleStorage');

    const currOwnerAddr = getOwnerAddr();

    const ownerSigner = await hre.ethers.provider.getSigner(currOwnerAddr);

    if (!isFork) {
        await impersonateAccount(currOwnerAddr);
    }

    let strategyStorage = await hre.ethers.getContractAt('StrategyStorage', strategySubAddr);
    let bundleStorage = await hre.ethers.getContractAt('BundleStorage', bundleSubAddr);

    strategyStorage = strategyStorage.connect(ownerSigner);
    bundleStorage = bundleStorage.connect(ownerSigner);

    await strategyStorage.changeEditPermission(true);
    await bundleStorage.changeEditPermission(true);

    if (!isFork) {
        await stopImpersonatingAccount(currOwnerAddr);
    }
};

async function setForkForTesting() {
    const senderAcc = (await hre.ethers.getSigners())[0];
    const setBalanceMethod = hre.network.config.isAnvil ? 'anvil_setBalance' : 'hardhat_setBalance';
    await hre.network.provider.send(setBalanceMethod, [
        senderAcc.address,
        '0xC9F2C9CD04674EDEA40000000',
    ]);
    await hre.network.provider.send(setBalanceMethod, [OWNER_ACC, '0xC9F2C9CD04674EDEA40000000']);

    const setNextBlockBaseFeeMethod = hre.network.config.isAnvil
        ? 'anvil_setNextBlockBaseFeePerGas'
        : 'hardhat_setNextBlockBaseFeePerGas';

    await hre.network.provider.send(setNextBlockBaseFeeMethod, [
        '0x1', // 1 wei
    ]);
}

const resetForkToBlock = async (block) => {
    cachedTokenPrices = {};
    let rpcUrl = process.env.ETHEREUM_NODE;

    if (network !== 'mainnet') {
        rpcUrl = process.env[`${network.toUpperCase()}_NODE`];
    }

    const resetMethod = hre.network.config.isAnvil ? 'anvil_reset' : 'hardhat_reset';

    if (block) {
        await hre.network.provider.request({
            method: resetMethod,
            params: [
                {
                    forking: {
                        jsonRpcUrl: rpcUrl,
                        blockNumber: block,
                    },
                },
            ],
        });
    } else {
        await hre.network.provider.request({
            method: resetMethod,
            params: [
                {
                    forking: {
                        jsonRpcUrl: rpcUrl,
                    },
                },
            ],
        });
    }
    await setForkForTesting();
};

const setupExchangeFork = async (sellAction = 'DFSSell') => {
    if (!isNetworkFork()) await resetForkToBlock();
    // A registry upgrade would advance the fork clock past live quote deadlines.
    const { deployedBytecode } = await hre.artifacts.readArtifact(sellAction);
    await setCode(await getAddrFromRegistry(sellAction), deployedBytecode);
};
const mockChainlinkPriceFeed = async () => {
    const mockChainlinkFeedRegistryBytecode =
        require('../../artifacts/contracts/mocks/test/MockChainlinkFeedRegistry.sol/MockChainlinkFeedRegistry.json').deployedBytecode;
    await setCode(addrs[network].FEED_REGISTRY, mockChainlinkFeedRegistryBytecode);
    const registryInstance = await hre.ethers.getContractFactory('MockChainlinkFeedRegistry');
    const registry = await registryInstance.attach(addrs[network].FEED_REGISTRY);

    return registry;
};

const setMockPrice = async (mockContract, roundId, token, price) => {
    const USD_QUOTE = '0x0000000000000000000000000000000000000348';
    const formattedPrice = price * 1e8;
    const c = await hre.ethers.getContractAt(
        'MockChainlinkFeedRegistry',
        addrs[network].FEED_REGISTRY,
    );
    await c.setRoundData(token, USD_QUOTE, roundId, formattedPrice);
};

const filterEthersObject = (obj) => {
    if (typeof obj !== 'object') return obj;
    if (obj instanceof hre.ethers.BigNumber) return obj.toString();

    const keys = Object.keys(obj);
    const stringKeys = keys.filter((key, i) => +key !== i);

    if (stringKeys.length !== 0) {
        return stringKeys.reduce(
            (acc, key) => ({ ...acc, [key]: filterEthersObject(obj[key]) }),
            {},
        );
    }
    return keys.map((key) => filterEthersObject(obj[key]));
};

const isProxySafe = (proxy) => proxy.functions.nonce !== undefined;

const isProxyDSAProxy = async (proxy) => {
    try {
        const version = await proxy.version();
        return version.eq(2);
    } catch (error) {
        return false;
    }
};

const isSFProxy = async (proxy) => {
    try {
        const mockSmartWalletUtils = await deployContract('MockSmartWalletUtils');
        return await mockSmartWalletUtils.isSFProxy(proxy.address);
    } catch (error) {
        return false;
    }
};

// executes tx through wallet depending the type
const executeTxFromProxy = async (proxy, targetAddr, callData, ethValue = 0) => {
    let receipt;

    // If signer is not set, try setting it with _address
    if (!proxy.signer.address) {
        // eslint-disable-next-line no-underscore-dangle
        proxy.signer.address = proxy.signer._address;
    }

    if (isProxySafe(proxy)) {
        receipt = await executeSafeTx(
            proxy.signer.address,
            proxy,
            targetAddr,
            callData,
            1,
            ethValue,
        );
    } else {
        const isDSAProxy = await isProxyDSAProxy(proxy);
        const isSFProxyCheck = await isSFProxy(proxy);

        if (isDSAProxy) {
            await impersonateAccount(proxy.signer.address);
            receipt = await proxy['cast(string[],bytes[],address)'](
                ['DEFI-SAVER-A'],
                [callData],
                nullAddress,
                {
                    gasLimit: 10000000,
                    value: ethValue,
                },
            );
            await stopImpersonatingAccount(proxy.signer.address);
        } else if (isSFProxyCheck) {
            const sfProxyEntryPointAddr = await getAddrFromRegistry('SFProxyEntryPoint');
            receipt = await proxy.execute(sfProxyEntryPointAddr, callData, {
                gasLimit: 10000000,
                value: ethValue,
            });
        } else {
            // Default to DSProxy execution
            receipt = await proxy['execute(address,bytes)'](targetAddr, callData, {
                gasLimit: 10000000,
                value: ethValue,
            });
        }
    }

    return receipt;
};

const WALLETS = ['DS_PROXY', 'SAFE', 'DSA_PROXY', 'SF_PROXY'];
const isWalletNameDsProxy = (w) => w === 'DS_PROXY';
const isWalletNameDsaProxy = (w) => w === 'DSA_PROXY';
const isWalletNameSFProxy = (w) => w === 'SF_PROXY';

const generateIds = () => {
    const idsMap = {};
    const files = findAllFiles('./contracts');

    // add extra non-contract name ids
    files.push('/StrategyExecutorID.sol');
    files.push('/FLActionL2.sol');
    files.push('/MStableDeposit.sol');
    files.push('/MStableWithdraw.sol');
    files.push('/RariDeposit.sol');
    files.push('/RariWithdraw.sol');
    files.push('/FLMorphoBlue.sol');
    files.push('/FLAaveV3.sol');
    files.push('/FLAaveV3WithFee.sol');
    files.push('/FLAaveV2.sol');
    files.push('/FLMaker.sol');
    files.push('/FLBalancer.sol');
    files.push('/BalancerV2Supply.sol');
    files.push('/BalancerV2Withdraw.sol');
    files.push('/BalancerV2Claim.sol');

    files.forEach((filePath) => {
        const fileName = filePath.split('/').pop().split('.')[0];
        const id = getNameId(fileName);

        idsMap[id] = { fileName, filePath };
        // add id if it's contract name + New at the end
        idsMap[`${id}New`] = { fileName: `${fileName}New`, filePath };
    });

    return idsMap;
};

const expectError = (errString, expectedErrSig) => {
    const expectedErrName = expectedErrSig.split('(')[0];
    if (errString.includes(expectedErrName) || errString.includes(getNameId(expectedErrSig))) {
        expect(true).to.be.equal(true);
    } else {
        expect(true).to.be.equal(false);
    }
};

const getStrategyExecutorContract = async () => {
    const strategyContractName = network === 'mainnet' ? 'StrategyExecutor' : 'StrategyExecutorL2';
    const strategyExecutor = await hre.ethers.getContractAt(
        strategyContractName,
        addrs[network].STRATEGY_EXECUTOR_ADDR,
    );
    return strategyExecutor;
};

const getAndSetMockExchangeWrapper = async (acc, newAddr, isFork = false) => {
    const mockExchangeName =
        network === 'mainnet' ? 'MockExchangeWrapperUsdFeed' : 'MockExchangeWrapperUsdFeedL2';
    const mockWrapper = await redeploy(mockExchangeName, isFork);
    await setNewExchangeWrapper(acc, mockWrapper.address);
    return mockWrapper;
};

const addBalancerFlLiquidity = async (tokenAddr) => {
    await setBalance(tokenAddr, BALANCER_VAULT_ADDR, hre.ethers.utils.parseUnits('1000000000', 18));
};

// Helper function to get enum name from value
const getCloseStrategyTypeName = (value) => {
    const enumNames = [
        'TAKE_PROFIT_IN_COLLATERAL',
        'STOP_LOSS_IN_COLLATERAL',
        'TAKE_PROFIT_IN_DEBT',
        'STOP_LOSS_IN_DEBT',
        'TAKE_PROFIT_AND_STOP_LOSS_IN_COLLATERAL',
        'TAKE_PROFIT_IN_COLLATERAL_AND_STOP_LOSS_IN_DEBT',
        'TAKE_PROFIT_AND_STOP_LOSS_IN_DEBT',
        'TAKE_PROFIT_IN_DEBT_AND_STOP_LOSS_IN_COLLATERAL',
    ];
    return enumNames[value] || `UNKNOWN_${value}`;
};

// Close strategy configurations for testing
const getCloseStrategyConfigs = (automationSdk) => [
    // Take Profit Only - In Collateral (very high quote price = always triggers)
    {
        stopLossPrice: 0,
        stopLossType: null,
        takeProfitPrice: 0.00000001, // Minimal price - will always trigger
        takeProfitType: automationSdk.enums.CloseToAssetType.COLLATERAL,
    },
    // Stop Loss Only - In Collateral (very low quote price = always triggers)
    {
        stopLossPrice: 999_999 * 1e8, // Maximum price - will always trigger
        stopLossType: automationSdk.enums.CloseToAssetType.COLLATERAL,
        takeProfitPrice: 0,
        takeProfitType: null,
    },
    // Take Profit Only - In Debt
    {
        stopLossPrice: 0,
        stopLossType: null,
        takeProfitPrice: 0.00000001, // Minimal price - will always trigger
        takeProfitType: automationSdk.enums.CloseToAssetType.DEBT,
    },
    // Stop Loss Only - In Debt
    {
        stopLossPrice: 999_999 * 1e8, // Maximum price - will always trigger
        stopLossType: automationSdk.enums.CloseToAssetType.DEBT,
        takeProfitPrice: 0,
        takeProfitType: null,
    },
    // Both - In Collateral
    {
        stopLossPrice: 999_999 * 1e8, // Maximum price - will always trigger
        stopLossType: automationSdk.enums.CloseToAssetType.COLLATERAL,
        takeProfitPrice: 0.00000001, // Minimal price - will always trigger
        takeProfitType: automationSdk.enums.CloseToAssetType.COLLATERAL,
    },
    // Take Profit In Collateral, Stop Loss In Debt
    {
        stopLossPrice: 999_999 * 1e8, // Maximum price - will always trigger
        stopLossType: automationSdk.enums.CloseToAssetType.DEBT,
        takeProfitPrice: 0.00000001, // Minimal price - will always trigger
        takeProfitType: automationSdk.enums.CloseToAssetType.COLLATERAL,
    },
    // Both - In Debt
    {
        stopLossPrice: 999_999 * 1e8, // Maximum price - will always trigger
        stopLossType: automationSdk.enums.CloseToAssetType.DEBT,
        takeProfitPrice: 0.00000001, // Minimal price - will always trigger
        takeProfitType: automationSdk.enums.CloseToAssetType.DEBT,
    },
    // Take Profit In Debt, Stop Loss In Collateral
    {
        stopLossPrice: 999_999 * 1e8, // Maximum price - will always trigger
        stopLossType: automationSdk.enums.CloseToAssetType.COLLATERAL,
        takeProfitPrice: 0.00000001, // Minimal price - will always trigger
        takeProfitType: automationSdk.enums.CloseToAssetType.DEBT,
    },
];

const isCloseToDebtType = (automationSdk, closeStrategyType) => {
    return (
        closeStrategyType === automationSdk.enums.CloseStrategyType.TAKE_PROFIT_IN_DEBT ||
        closeStrategyType === automationSdk.enums.CloseStrategyType.STOP_LOSS_IN_DEBT ||
        closeStrategyType ===
            automationSdk.enums.CloseStrategyType.TAKE_PROFIT_AND_STOP_LOSS_IN_DEBT ||
        closeStrategyType ===
            automationSdk.enums.CloseStrategyType.TAKE_PROFIT_IN_DEBT_AND_STOP_LOSS_IN_COLLATERAL
    );
};

module.exports = {
    addToExchangeAggregatorRegistry,
    getAddrFromRegistry,
    getProxy,
    getProxyWithSigner,
    redeploy,
    send,
    approve,
    balanceOf,
    formatExchangeObj,
    formatExchangeObjSdk,
    formatExchangeObjForOffchain,
    formatMockExchangeObjUsdFeed,
    isEth,
    sendEther,
    impersonateAccount,
    stopImpersonatingAccount,
    convertToWeth,
    depositToWeth,
    timeTravel,
    fetchStandardAmounts,
    setNewExchangeWrapper,
    setupExchangeFork,
    fetchAmountinUSDPrice,
    getGasUsed,
    getNameId,
    getChainLinkPrice,
    getLocalTokenPrice,
    calcGasToUSD,
    getProxyAuth,
    getAllowance,
    openStrategyAndBundleStorage,
    redeployCore,
    getOwnerAddr,
    setNativeBalance,
    ensureForkRegistryEntries,
    getAdminAddr,
    getWeth,
    BN2Float,
    Float2BN,
    callDataCost,
    mockChainlinkPriceFeed,
    setMockPrice,
    getNftOwner,
    isProxySafe,
    getSparkFLFee,
    setNetwork,
    setBalance,
    takeSnapshot,
    revertToSnapshot,
    mineBlock,
    setForkForTesting,
    resetForkToBlock,
    balanceOfOnTokenInBlock,
    formatExchangeObjCurve,
    formatMockExchangeObj,
    cacheChainlinkPrice,
    expectCloseEq,
    setContractAt,
    getContractFromRegistry,
    filterEthersObject,
    curveApiInit,
    executeTxFromProxy,
    generateIds,
    approveContractInRegistry,
    isWalletNameDsProxy,
    fetchAmountInUSDPrice,
    fetchTokenPriceInUSD,
    isNetworkFork,
    setCode,
    expectError,
    toBytes32,
    getStrategyExecutorContract,
    getAndSetMockExchangeWrapper,
    addBalancerFlLiquidity,
    isWalletNameDsaProxy,
    isWalletNameSFProxy,
    isProxyDSAProxy,
    isSFProxy,
    createDsaProxy,
    createSFProxy,
    whitelistContractForSFProxy,
    getCloseStrategyTypeName,
    getCloseStrategyConfigs,
    isCloseToDebtType,
    fetchAmountInUSDPriceByAddress,
    formatMockExchangeObjUsingExistingPrices,
    addrs,
    AVG_GAS_PRICE,
    standardAmounts,
    nullAddress,
    dydxTokens,
    REGISTRY_ADDR,
    AAVE_MARKET,
    DAI_ADDR,
    KYBER_WRAPPER,
    UNISWAP_WRAPPER,
    OASIS_WRAPPER,
    WETH_ADDRESS,
    ETH_ADDR,
    OWNER_ACC,
    ADMIN_ACC,
    USDC_ADDR,
    AAVE_FL_FEE,
    AAVE_V3_FL_FEE,
    MIN_VAULT_DAI_AMOUNT,
    MIN_VAULT_RAI_AMOUNT,
    RAI_ADDR,
    MAX_UINT,
    MAX_UINT128,
    LOGGER_ADDR,
    UNIV3ROUTER_ADDR,
    UNIV3POSITIONMANAGER_ADDR,
    YEARN_REGISTRY_ADDRESS,
    placeHolderAddr,
    STETH_ADDRESS,
    UNIV2_ROUTER_ADDRESS,
    BAL_ADDR,
    AUNI_ADDR,
    AWETH_ADDR,
    ADAI_ADDR,
    UNI_ADDR,
    ALINK_ADDR,
    LINK_ADDR,
    USDT_ADDR,
    BUSD_ADDR,
    AWBTC_ADDR,
    WBTC_ADDR,
    WSTETH_ADDRESS,
    A_WSETH_TOKEN_ADDR,
    LUSD_ADDR,
    rariDaiFundManager,
    rdptAddress,
    rariUsdcFundManager,
    rsptAddress,
    AAVE_MARKET_OPTIMISM,
    network,
    chainIds,
    BLUSD_ADDR,
    BOND_NFT_ADDR,
    AAVE_V2_MARKET_ADDR,
    WALLETS,
    BOLD_ADDR,
    BALANCER_VAULT_ADDR,
    EETH_ADDR,
    ETHER_FI_LIQUIDITY_POOL,
};
