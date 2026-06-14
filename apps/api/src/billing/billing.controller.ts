import {
  Controller, Get, Post, Body, Param, Headers, UseGuards, Request, HttpCode, HttpStatus
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BillingService, SubscribeDto, VerifyPaymentDto } from './billing.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Billing')
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Razorpay webhook (no auth — signature-verified)' })
  handleWebhook(@Body() payload: any, @Headers('x-razorpay-signature') sig: string) {
    return this.billingService.handleWebhook(payload, sig);
  }

  @Get(':projectId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get billing info for a project' })
  getBilling(@Param('projectId') projectId: string, @Request() req: any) {
    return this.billingService.getProjectBilling(projectId, req.user.id);
  }

  @Post(':projectId/subscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Create Razorpay order to upgrade plan' })
  subscribe(@Param('projectId') projectId: string, @Body() dto: SubscribeDto, @Request() req: any) {
    return this.billingService.createOrder(projectId, req.user.id, dto);
  }

  @Post(':projectId/verify-payment')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Verify Razorpay payment and upgrade plan' })
  verifyPayment(@Param('projectId') projectId: string, @Body() dto: VerifyPaymentDto, @Request() req: any) {
    return this.billingService.verifyPayment(projectId, req.user.id, dto);
  }

  @Post(':projectId/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Cancel subscription and downgrade to Free' })
  cancel(@Param('projectId') projectId: string, @Request() req: any) {
    return this.billingService.cancelSubscription(projectId, req.user.id);
  }
}
