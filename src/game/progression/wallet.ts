import { WalletSaveData } from '@/src/types/game';
import { loadSaveData, writeSaveData } from './saveSystem';

export function createDefaultWallet(): WalletSaveData {
  return {
    coins: 60,
    ownedWeapons: ['wooden_sword'],
    equippedWeapon: 'wooden_sword',
    weaponUpgrades: {},
    totalCoinsEarned: 0,
  };
}

export function loadWallet(): WalletSaveData {
  const save = loadSaveData();
  return {
    coins: save.coins,
    ownedWeapons: save.ownedWeapons,
    equippedWeapon: save.equippedWeapon,
    weaponUpgrades: save.weaponUpgrades,
    totalCoinsEarned: save.totalCoinsEarned,
  };
}

export function saveWallet(wallet: WalletSaveData): void {
  const save = loadSaveData();
  writeSaveData({
    ...save,
    hasExistingSave: true,
    coins: wallet.coins,
    ownedWeapons: wallet.ownedWeapons,
    equippedWeapon: wallet.equippedWeapon,
    weaponUpgrades: wallet.weaponUpgrades,
    totalCoinsEarned: wallet.totalCoinsEarned,
  });
}
