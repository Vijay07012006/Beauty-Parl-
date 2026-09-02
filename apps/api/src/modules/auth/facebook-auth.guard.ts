import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class FacebookAuthGuard extends AuthGuard('facebook') {
  canActivate(context: ExecutionContext) {
    const appId = process.env.FACEBOOK_APP_ID;
    if (!appId || appId === 'placeholder_id') {
      throw new UnauthorizedException('Facebook OAuth is not configured in this environment.');
    }
    return super.canActivate(context);
  }
}
