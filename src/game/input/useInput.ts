import { useEffect } from 'react';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { soundEngine } from '@/src/audio/soundEngine';
import { WEAPON_CATALOG } from '@/src/game/weapons/weaponCatalog';

export interface InputSnapshot {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  crouch: boolean;
  dive: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  attackPressed: boolean;
  pointerLocked: boolean;
  virtualMoveX: number;
  virtualMoveY: number;
  virtualCrouch: boolean;
}

export const inputState: InputSnapshot = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
  crouch: false,
  dive: false,
  jumpPressed: false,
  interactPressed: false,
  attackPressed: false,
  pointerLocked: false,
  virtualMoveX: 0,
  virtualMoveY: 0,
  virtualCrouch: false,
};

let jumpBufferTimer = 0;
let interactBufferTimer = 0;
let attackBufferTimer = 0;
let dashBufferTimer = 0;
let focusPulseBufferTimer = 0;

export function triggerAttackInput(): void {
  attackBufferTimer = 0.2;
}

export function triggerJumpInput(): void {
  jumpBufferTimer = 0.16;
}

export function triggerInteractInput(): void {
  interactBufferTimer = 0.32;
}

export function triggerDashInput(): void {
  dashBufferTimer = 0.2;
}

export function triggerFocusPulseInput(): void {
  focusPulseBufferTimer = 0.25;
}

export function setVirtualJoystick(x: number, y: number): void {
  inputState.virtualMoveX = Math.max(-1, Math.min(1, x));
  inputState.virtualMoveY = Math.max(-1, Math.min(1, y));
}

export function setVirtualCrouch(active: boolean): void {
  inputState.virtualCrouch = active;
}

export function consumeJumpBuffer(): boolean {
  if (jumpBufferTimer > 0) {
    jumpBufferTimer = 0;
    return true;
  }
  return false;
}

export function hasInteractBuffer(): boolean {
  return interactBufferTimer > 0;
}

export function consumeInteractBuffer(): boolean {
  if (interactBufferTimer > 0) {
    interactBufferTimer = 0;
    return true;
  }
  return false;
}

export function consumeAttackBuffer(): boolean {
  if (attackBufferTimer > 0) {
    attackBufferTimer = 0;
    return true;
  }
  return false;
}

export function consumeDashBuffer(): boolean {
  if (dashBufferTimer > 0) {
    dashBufferTimer = 0;
    return true;
  }
  return false;
}

export function consumeFocusPulseBuffer(): boolean {
  if (focusPulseBufferTimer > 0) {
    focusPulseBufferTimer = 0;
    return true;
  }
  return false;
}

export function tickInputBuffers(dt: number): void {
  if (jumpBufferTimer > 0) jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
  if (interactBufferTimer > 0) interactBufferTimer = Math.max(0, interactBufferTimer - dt);
  if (attackBufferTimer > 0) attackBufferTimer = Math.max(0, attackBufferTimer - dt);
  if (dashBufferTimer > 0) dashBufferTimer = Math.max(0, dashBufferTimer - dt);
  if (focusPulseBufferTimer > 0) focusPulseBufferTimer = Math.max(0, focusPulseBufferTimer - dt);
}

export function clearHeldInputs(): void {
  inputState.forward = false;
  inputState.backward = false;
  inputState.left = false;
  inputState.right = false;
  inputState.sprint = false;
  inputState.crouch = false;
  inputState.dive = false;
  inputState.jumpPressed = false;
  inputState.interactPressed = false;
  inputState.attackPressed = false;
  inputState.virtualMoveX = 0;
  inputState.virtualMoveY = 0;
  inputState.virtualCrouch = false;
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'Space') return 'Space';
  return code;
}

export function useGameInput(canvasElement: HTMLCanvasElement | null): void {
  useEffect(() => {
    let dragging = false;
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let lastX = 0;
    let lastY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      const {
        phase,
        activePuzzleId,
        activeMenuModal,
        inSafeZone,
        settings,
        closePuzzle,
        setMenuModal,
        pauseGame,
        resumeGame,
      } = useGameStore.getState();

      // Do not capture gameplay keys when user is actively remapping controls in Settings
      if (activeMenuModal === 'settings') return;

      if (e.code === 'Escape') {
        if (activePuzzleId) {
          closePuzzle();
          return;
        }
        if (activeMenuModal !== 'none') {
          setMenuModal('none');
          return;
        }
        if (phase === 'playing') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          pauseGame();
        } else if (phase === 'paused') {
          resumeGame();
        }
        return;
      }

      if (phase !== 'playing' || activePuzzleId) return;

      const kb = settings.keyBindings;

      if (e.code === kb.shop) {
        if (activeMenuModal === 'shop') {
          setMenuModal('none');
        } else if (inSafeZone || useGameStore.getState().gameMode === 'practice') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          clearHeldInputs();
          setMenuModal('shop');
        } else {
          useGameStore
            .getState()
            .pushNotification('Visit your Camp Safe Zone to open the Weapon Shop!', 'info');
        }
        return;
      }

      if (activeMenuModal !== 'none') return;

      if (e.code === kb.forward || e.code === 'ArrowUp') inputState.forward = true;
      if (e.code === kb.backward || e.code === 'ArrowDown') inputState.backward = true;
      if (e.code === kb.left || e.code === 'ArrowLeft') inputState.left = true;
      if (e.code === kb.right || e.code === 'ArrowRight') inputState.right = true;
      if (e.code === kb.sprint || e.code === 'ShiftRight') inputState.sprint = true;
      if (e.code === kb.crouch || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        inputState.crouch = true;
      }
      if (e.code === kb.dive) inputState.dive = true;

      if (e.code === kb.jump) {
        if (!e.repeat) {
          inputState.jumpPressed = true;
          jumpBufferTimer = 0.16;
        }
        e.preventDefault();
      }
      if (e.code === kb.interact) {
        if (!e.repeat) {
          inputState.interactPressed = true;
          interactBufferTimer = 0.32;
        }
      }
      if (e.code === kb.attack || e.code === 'KeyJ') {
        if (!e.repeat) {
          inputState.attackPressed = true;
          attackBufferTimer = 0.2;
        }
      }

      // Dodge Dash Roll [R]
      if (e.code === 'KeyR' && !e.repeat) {
        dashBufferTimer = 0.2;
      }

      // Focus Pulse Scan [V]
      if (e.code === 'KeyV' && !e.repeat) {
        focusPulseBufferTimer = 0.25;
      }

      // Quick-Swap Owned Weapons [1..9] or [Tab]
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) {
          const st = useGameStore.getState();
          if (st.ownedWeapons.length > 1) {
            const curIdx = st.ownedWeapons.indexOf(st.equippedWeapon);
            const nextId = st.ownedWeapons[(curIdx + 1) % st.ownedWeapons.length];
            if (st.equipWeapon(nextId)) {
              soundEngine.playWeaponSwap();
            }
          }
        }
      } else if (e.code.startsWith('Digit') && !e.repeat) {
        const slotIdx = Number(e.code.slice(5)) - 1;
        const st = useGameStore.getState();
        if (slotIdx >= 0 && slotIdx < st.ownedWeapons.length) {
          const ownedId = st.ownedWeapons[slotIdx];
          if (st.equippedWeapon !== ownedId && st.equipWeapon(ownedId)) {
            soundEngine.playWeaponSwap();
          }
        } else if (slotIdx >= 0 && slotIdx < WEAPON_CATALOG.length) {
          const targetWeapon = WEAPON_CATALOG[slotIdx];
          if (st.ownedWeapons.includes(targetWeapon.id)) {
            if (st.equippedWeapon !== targetWeapon.id && st.equipWeapon(targetWeapon.id)) {
              soundEngine.playWeaponSwap();
            }
          } else {
            st.pushNotification(
              `Slot ${slotIdx + 1} empty — buy more weapons in Armory [${formatKeyCode(kb.shop)}]!`,
              'info'
            );
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const kb = useGameStore.getState().settings.keyBindings;

      if (e.code === kb.forward || e.code === 'ArrowUp') inputState.forward = false;
      if (e.code === kb.backward || e.code === 'ArrowDown') inputState.backward = false;
      if (e.code === kb.left || e.code === 'ArrowLeft') inputState.left = false;
      if (e.code === kb.right || e.code === 'ArrowRight') inputState.right = false;
      if (e.code === kb.sprint || e.code === 'ShiftRight') inputState.sprint = false;
      if (e.code === kb.crouch || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        inputState.crouch = false;
      }
      if (e.code === kb.dive) inputState.dive = false;
      if (e.code === kb.jump) inputState.jumpPressed = false;
      if (e.code === kb.interact) inputState.interactPressed = false;
      if (e.code === kb.attack || e.code === 'KeyJ') inputState.attackPressed = false;
    };

    const applyLookDelta = (dx: number, dy: number) => {
      const { phase, activePuzzleId, activeMenuModal, settings } = useGameStore.getState();
      if (phase !== 'playing' || activePuzzleId || activeMenuModal !== 'none') return;
      const sens = 0.0024 * settings.mouseSensitivity * settings.cameraSensitivity;
      const pitchDelta = (settings.invertY ? -dy : dy) * sens;
      runtimeState.cameraYaw -= dx * sens;
      runtimeState.cameraPitch = Math.max(
        -0.18,
        Math.min(1.15, runtimeState.cameraPitch + pitchDelta)
      );
    };

    const onMouseDown = (e: MouseEvent) => {
      soundEngine.unlock();
      const { phase, activePuzzleId, activeMenuModal } = useGameStore.getState();
      if (phase !== 'playing' || activePuzzleId || activeMenuModal !== 'none') return;

      if (e.button === 2) {
        dashBufferTimer = 0.2;
        return;
      }

      if (e.button === 0 && document.pointerLockElement === canvasElement) {
        attackBufferTimer = 0.2;
        return;
      }

      if (e.target === canvasElement && e.button === 0) {
        dragging = true;
        downX = e.clientX;
        downY = e.clientY;
        downTime = performance.now();
        lastX = e.clientX;
        lastY = e.clientY;
        if (!document.pointerLockElement && canvasElement?.requestPointerLock) {
          try {
            const p = canvasElement.requestPointerLock() as unknown as Promise<void> | undefined;
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // Drag-to-look fallback active
          }
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      const { phase, activePuzzleId, activeMenuModal } = useGameStore.getState();
      if (phase === 'playing' && !activePuzzleId && activeMenuModal === 'none') {
        e.preventDefault();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (dragging && e.button === 0) {
        const distMoved = Math.hypot(e.clientX - downX, e.clientY - downY);
        const heldMs = performance.now() - downTime;
        const { phase, activePuzzleId, activeMenuModal } = useGameStore.getState();
        if (
          phase === 'playing' &&
          !activePuzzleId &&
          activeMenuModal === 'none' &&
          distMoved < 6 &&
          heldMs < 210
        ) {
          attackBufferTimer = 0.2;
        }
      }
      dragging = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === canvasElement) {
        applyLookDelta(e.movementX, e.movementY);
      } else if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        applyLookDelta(dx, dy);
      }
    };

    const onWheel = (e: WheelEvent) => {
      const { phase, activePuzzleId, activeMenuModal } = useGameStore.getState();
      if (phase !== 'playing' || activePuzzleId || activeMenuModal !== 'none') return;
      runtimeState.cameraDistance = Math.max(
        3.5,
        Math.min(13.5, runtimeState.cameraDistance + e.deltaY * 0.005)
      );
    };

    const onPointerLockChange = () => {
      inputState.pointerLocked = document.pointerLockElement === canvasElement;
    };

    const onBlur = () => {
      clearHeldInputs();
      dragging = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('blur', onBlur);
    };
  }, [canvasElement]);
}
