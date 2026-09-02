import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  canActivate(context: ExecutionContext) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId || clientId === 'placeholder_id') {
      throw new UnauthorizedException('Google OAuth is not configured in this environment.');
    }
    return super.canActivate(context);
  }
}
