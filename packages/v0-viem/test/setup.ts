import { createViemTest } from "@morpho-org/test/vitest";
import { mainnet, arbitrum } from "viem/chains";

// Kill process using port 10005
// lsof -ti:10005 | xargs kill -9

export const test = createViemTest(mainnet, {
  forkUrl: process.env.MAINNET_RPC_URL,
  forkBlockNumber: 22_253_107,
});

export const test2 = createViemTest(mainnet, {
  forkUrl: process.env.MAINNET_RPC_URL,
  forkBlockNumber: 22_925_689,
});

export const test3 = createViemTest(mainnet, {
  forkUrl: process.env.MAINNET_RPC_URL,
  forkBlockNumber: 22_868_385,
});

// v0.6.0 vault on Arbitrum — block at deployment
export const testArbitrumV060Deploy = createViemTest(arbitrum, {
  forkUrl: process.env.ARBITRUM_RPC_URL,
  forkBlockNumber: 442_440_547,
});

// v0.6.0 vault on Arbitrum — block after post-deployment config updates
export const testArbitrumV060PostDeploy = createViemTest(arbitrum, {
  forkUrl: process.env.ARBITRUM_RPC_URL,
  forkBlockNumber: 442_442_579,
});

// v1.0.0 test vault on Arbitrum — last block of its scripted session; each test reads an earlier block
export const testArbitrumV100 = createViemTest(arbitrum, {
  forkUrl: process.env.ARBITRUM_RPC_URL,
  forkBlockNumber: 534_442_571,
});
