import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthSession } from '../../auth/auth.service';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Public } from '../../auth/decorators/public.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { PaginationQuery } from '../../common/utils/pagination.util';
import { CouriersService } from './couriers.service';
import { CreateCourierDto, UpdateCourierStatusDto } from './dto/courier.dto';

@ApiTags('Entregadores')
@Controller('couriers')
export class CouriersController {
  constructor(private readonly couriers: CouriersService) {}

  @Public()
  @Post()
  @ApiOperation({ summary: 'Cadastra entregador parceiro (status PENDING)' })
  create(@Body() dto: CreateCourierDto): Promise<AuthSession> {
    return this.couriers.create(dto);
  }

  @Roles('COURIER')
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Dados do entregador autenticado' })
  me(@CurrentUser() user: AuthUser) {
    return this.couriers.me(user);
  }

  @Roles('COURIER')
  @ApiBearerAuth()
  @Post('me/restaurants/:restaurantId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Entregador se associa a um restaurante parceiro' })
  join(
    @CurrentUser() user: AuthUser,
    @Param('restaurantId', new ParseUUIDPipe()) restaurantId: string,
  ) {
    return this.couriers.joinRestaurant(user, restaurantId);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'Lista entregadores (admin)' })
  list(@Query() query: PaginationQuery) {
    return this.couriers.list(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Patch(':id/status')
  @ApiOperation({ summary: 'Aprova, suspende ou reativa entregador (admin)' })
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCourierStatusDto,
  ) {
    return this.couriers.updateStatus(id, dto.status);
  }
}
