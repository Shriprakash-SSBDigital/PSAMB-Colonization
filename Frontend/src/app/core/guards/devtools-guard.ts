import { CanActivateFn } from '@angular/router';

export const devtoolsGuard: CanActivateFn = (route, state) => {
  return true;
};
