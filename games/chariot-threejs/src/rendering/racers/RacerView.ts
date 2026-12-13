import type { ChariotState } from '../../game/vehicle/ChariotState';
import { PrototypeChariotView } from '../PrototypeChariotView';
import type { RacerAsset } from './RacerAsset';
import { RacerAnimationController } from './RacerAnimationController';

/** Visual assembly boundary. The logical racer remains the simulation contract. */
export class RacerView extends PrototypeChariotView {
  readonly animationController = new RacerAnimationController();
  compose(asset: RacerAsset): void {
    Object.values(asset).forEach((part) => {
      if (Array.isArray(part)) part.forEach((object) => this.root.add(object));
      else if (part) this.root.add(part);
    });
  }

  override update(state: ChariotState, deltaVisualSeconds: number): void {
    super.update(state, deltaVisualSeconds);
    this.animationController.update(
      deltaVisualSeconds,
      Math.hypot(state.velocity.x, state.velocity.z),
      state.isDrifting,
    );
  }

  override dispose(): void {
    this.animationController.dispose();
    super.dispose();
  }
}
