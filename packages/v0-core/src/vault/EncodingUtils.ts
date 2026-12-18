import { encodeAbiParameters, encodeFunctionData, parseAbiParameter, parseAbiParameters, type Address, type Hex } from "viem";
import type { AccessMode, InitStruct, InitStruct_v0_6_0, Rates } from "./Vault";

export namespace EncodingUtils {
  export const ERC20_STORAGE_LOCATION = '0x52c63247e1f47db19d5ce0460030c497f067ca4cebf71ba98eeadabe20bace00';
  export const ERC4626_STORAGE_LOCATION = '0x0773e532dfede91f04b12a73d3d2acd361424f41f76b4fb79f090161e36b4e00';
  export const ERC7540_STORAGE_LOCATION = '0x5c74d456014b1c0eb4368d944667a568313858a3029a650ff0cb7b56f8b57a00';
  export const FEE_MANAGER_STORAGE_LOCATION = '0xa5292f7ccd85acc1b3080c01f5da9af7799f2c26826bd4d79081d6511780bd00';
  export const OWNABLE_STORAGE_LOCATION = '0x9016d09d72d40fdae2fd8ceac6b6234c7706214fd39c1cd1e609a0528c199300';
  export const OWNABLE_2_STEP_UPGRADEABLE_STORAGE_LOCATION = '0x237e158222e3e6968b72b9db0d8043aacf074ad9f650f0d1606b4d82ee432c00';
  export const ROLES_STORAGE_LOCATION = '0x7c302ed2c673c3d6b4551cf74a01ee649f887e14fd20d13dbca1b6099534d900';
  export const VAULT_STORAGE_LOCATION = '0x0e6b3200a60a991c539f47dddaca04a18eb4bcf2b53906fb44751d827f001400';
  export const WHITELISTABLE_STORAGE_LOCATION = '0x083cc98ab296d1a1f01854b5f7a2f47df4425a56ba7b35f7faa3a336067e4800';
  export const GUARDRAILS_MANAGER_STORAGE_LOCATION = '0xd851cf94ad565ef91472fd51daf3f5f2311d4c6801bf4d880e94a7f28b854800';
  export const UNWIND_STORAGE_LOCATION = '0xe43583e9bfc07350d8184c74d6518596d0041135d67f823c9e220acf65584800';
  export const EIP1967_PROXY_IMPLEMENTATION_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc'

  /**
   * Encodes the initialization call for a vault.
   *
   * @param vault - The vault object containing the initialization parameters.
   * @returns The encoded initialization call data as a hexadecimal string.
   */
  export function initializeEncodedCall(
    vault: {
      asset: Address,
      name?: string,
      symbol?: string,
      safe: Address,
      whitelistManager: Address,
      valuationManager: Address,
      owner: Address,
      feeReceiver: Address,
      feeRates: Rates,
      isWhitelistActivated: boolean,
      cooldown: bigint,
      wrappedNativeToken: Address,
      feeRegistry: Address
    }): Hex {
    // Struct name disambiguated from the v0.6.0 encoder to avoid a viem
    // parameterCache collision: the cache key for `parseAbiParameter` drops
    // the struct shape when no `type` option is passed, so two encoders that
    // both used the name `InitStruct` would alias on the first-parsed shape.
    const initAbiParams = parseAbiParameter([
      'InitStructV05 init',
      'struct InitStructV05 { address underlying; string name; string symbol; address safe; address whitelistManager; address valuationManager; address admin; address feeReceiver; uint16 managementRate; uint16 performanceRate; bool enableWhitelist; uint256 rateUpdateCooldown; }',
    ])

    const init: InitStruct = {
      underlying: vault.asset,
      name: vault.name ?? "",
      symbol: vault.symbol ?? "",
      safe: vault.safe,
      whitelistManager: vault.whitelistManager,
      valuationManager: vault.valuationManager,
      admin: vault.owner,
      feeReceiver: vault.feeReceiver,
      managementRate: vault.feeRates.managementRate,
      performanceRate: vault.feeRates.performanceRate,
      enableWhitelist: vault.isWhitelistActivated,
      rateUpdateCooldown: vault.cooldown,
    };

    const initStructEncoded = encodeAbiParameters([initAbiParams], [init]);

    return encodeFunctionData({
      abi: [
        {
          type: 'function',
          name: 'initialize',
          stateMutability: 'nonpayable',
          inputs: [
            { name: 'initStruct', type: 'bytes' },
            { name: 'registry', type: 'address' },
            { name: 'wrappedNative', type: 'address' },
          ],
          outputs: [],
        },
      ],
      functionName: 'initialize',
      args: [initStructEncoded, vault.feeRegistry, vault.wrappedNativeToken],
    });
  }

  /**
   * Encodes the constructor params for a silo.
   *
   * @param vault - The vault object containing the silo constructor parameters.
   * @returns The encoded constructor call data as a hexadecimal string.
   */
  export function siloConstructorEncodedParams(vault: { asset: Address; wrappedNativeToken: Address }): Hex {
    const constructorEncoded = encodeAbiParameters(
      parseAbiParameters('address,address'),
      [vault.asset, vault.wrappedNativeToken]
    );

    return constructorEncoded
  }

  /**
   * Encodes the constructor params for a beacon proxy.
   *
   * @param vault - The vault object containing the initialization parameters.
   * @param beacon - The address of the beacon contract.
   * @returns The encoded constructor call data as a hexadecimal string.
   */
  export function beaconProxyConstructorEncodedParams(
    vault: {
      asset: Address,
      name?: string,
      symbol?: string,
      safe: Address,
      whitelistManager: Address,
      valuationManager: Address,
      owner: Address,
      feeReceiver: Address,
      feeRates: Rates,
      isWhitelistActivated: boolean,
      cooldown: bigint,
      wrappedNativeToken: Address,
      feeRegistry: Address
    },
    beacon: Address
  ) {
    const data = initializeEncodedCall(vault);
    return encodeAbiParameters(
      parseAbiParameters('address beacon, bytes data'),
      [beacon, data]
    );
  }

  /**
   * Encodes the constructor params for an OptinProxy.
   *
   * @param params - The OptinProxy constructor parameters.
   * @param params.logic - Initial logic implementation address. Can be address(0) for default logic.
   * @param params.logicRegistry - Address of the logic registry contract.
   * @param params.initialOwner - Initial owner/admin of the proxy.
   * @param params.initialDelay - Initial delay before proxy admin can upgrade.
   * @param params.data - Initialization data for the logic contract.
   * @returns Encoded constructor call data as hex string.
   */
  export function optinProxyConstructorEncodedParams(params: {
    logic: Address;
    logicRegistry: Address;
    initialOwner: Address;
    initialDelay: bigint;
    data: Hex;
  }): Hex {
    return encodeAbiParameters(
      parseAbiParameters('address _logic, address _logicRegistry, address _initialOwner, uint256 _initialDelay, bytes _data'),
      [params.logic, params.logicRegistry, params.initialOwner, params.initialDelay, params.data]
    );
  }

  /**
   * Encodes the constructor params for an OptinProxy with vault initialization.
   *
   * @param vault - The vault object with initialization parameters.
   * @param params - The OptinProxy parameters.
   * @param params.logic - Initial logic implementation address. Can be zero address for registry default.
   * @param params.logicRegistry - Address of the logic registry contract.
   * @param params.initialOwner - Initial owner/admin of the proxy.
   * @param params.initialDelay - Initial delay before proxy admin can upgrade.
   * @returns The encoded constructor call data as hex string.
   */
  export function optinProxyWithVaultInitConstructorEncodedParams(
    vault: {
      asset: Address,
      name?: string,
      symbol?: string,
      safe: Address,
      whitelistManager: Address,
      valuationManager: Address,
      owner: Address,
      feeReceiver: Address,
      feeRates: Rates,
      isWhitelistActivated: boolean,
      cooldown: bigint,
      wrappedNativeToken: Address,
      feeRegistry: Address
    },
    params: {
      logic: Address;
      logicRegistry: Address;
      initialOwner: Address;
      initialDelay: bigint;
    }
  ): Hex {
    const initData = initializeEncodedCall(vault);
    return optinProxyConstructorEncodedParams({ ...params, data: initData });
  }

  /**
   * Encodes the constructor call for a DelayProxyAdmin.
   *
   * @param params - The DelayProxyAdmin constructor parameters.
   * @param params.initialOwner - The address that will own the DelayProxyAdmin contract.
   * @param params.initialDelay - The initial delay period before upgrades can be executed.
   * @returns The encoded constructor call data as a hexadecimal string.
   */
  export function delayProxyAdminConstructorEncodedParams(params: {
    initialOwner: Address;
    initialDelay: bigint;
  }): Hex {
    return encodeAbiParameters(
      parseAbiParameters('address initialOwner, uint256 initialDelay'),
      [params.initialOwner, params.initialDelay]
    );
  }

  /**
   * Encodes the initialization call for a v0.6.0 vault.
   *
   * @param vault - The vault object containing the initialization parameters.
   * @returns The encoded initialization call data as a hexadecimal string.
   */
  export function initializeEncodedCall_v0_6_0(
    vault: {
      asset: Address,
      name?: string,
      symbol?: string,
      safe: Address,
      whitelistManager: Address,
      valuationManager: Address,
      owner: Address,
      feeReceiver: Address,
      feeRates: Rates,
      accessMode: AccessMode,
      securityCouncil: Address,
      externalSanctionsList: Address,
      initialTotalAssets: bigint,
      superOperator: Address,
      allowHighWaterMarkReset: boolean,
      wrappedNativeToken: Address,
      feeRegistry: Address,
    }): Hex {
    // See note in initializeEncodedCall about the InitStructV05 rename: same
    // reason here, the v0.6.0 encoder uses InitStructV06 so the viem cache
    // does not alias it with the v0.5 shape.
    const initAbiParams = parseAbiParameter([
      'InitStructV06 init',
      'struct InitStructV06 { address underlying; string name; string symbol; address safe; address whitelistManager; address valuationManager; address admin; address feeReceiver; uint16 managementRate; uint16 performanceRate; uint8 accessMode; uint16 entryRate; uint16 exitRate; uint16 haircutRate; address securityCouncil; address externalSanctionsList; uint256 initialTotalAssets; address superOperator; bool allowHighWaterMarkReset; }',
    ])

    const init: InitStruct_v0_6_0 = {
      underlying: vault.asset,
      name: vault.name ?? "",
      symbol: vault.symbol ?? "",
      safe: vault.safe,
      whitelistManager: vault.whitelistManager,
      valuationManager: vault.valuationManager,
      admin: vault.owner,
      feeReceiver: vault.feeReceiver,
      managementRate: vault.feeRates.managementRate,
      performanceRate: vault.feeRates.performanceRate,
      accessMode: vault.accessMode,
      entryRate: vault.feeRates.entryRate ?? 0,
      exitRate: vault.feeRates.exitRate ?? 0,
      haircutRate: vault.feeRates.haircutRate ?? 0,
      securityCouncil: vault.securityCouncil,
      externalSanctionsList: vault.externalSanctionsList,
      initialTotalAssets: vault.initialTotalAssets,
      superOperator: vault.superOperator,
      allowHighWaterMarkReset: vault.allowHighWaterMarkReset,
    };

    const initStructEncoded = encodeAbiParameters([initAbiParams], [init]);

    return encodeFunctionData({
      abi: [
        {
          type: 'function',
          name: 'initialize',
          stateMutability: 'nonpayable',
          inputs: [
            { name: 'initStruct', type: 'bytes' },
            { name: 'registry', type: 'address' },
            { name: 'wrappedNative', type: 'address' },
          ],
          outputs: [],
        },
      ],
      functionName: 'initialize',
      args: [initStructEncoded, vault.feeRegistry, vault.wrappedNativeToken],
    });
  }
}
