import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "./jwt-auth.guard.js";
import { OptionalJwtAuthGuard } from "./optional-jwt-auth.guard.js";

@Module({
    imports: [
        JwtModule.register({
            secret: process.env.JWT_SECRET!,
            signOptions: { expiresIn: '15m' }
        })
    ], 
    providers: [JwtAuthGuard,OptionalJwtAuthGuard],
    exports: [JwtModule,JwtAuthGuard, OptionalJwtAuthGuard,],
})
export class AuthModule {}