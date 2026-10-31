import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService, AuthSession } from '../../auth/auth.service';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Public } from '../../auth/decorators/public.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import {
  CreateMemberDto,
  CreateRestaurantDto,
  ListRestaurantsQuery,
  SubscribeDto,
  UpdateRestaurantDto,
} from './dto/restaurant.dto';
import { LoginDto } from '../../auth/dto/auth.dto';
import { RestaurantsService } from './restaurants.service';

@ApiTags('Restaurantes')
@Controller('restaurants')
export class RestaurantsController {
  constructor(
    private readonly restaurants: RestaurantsService,
    private readonly auth: AuthService,
  ) {}

  @Public()
  @Post()
  @ApiOperation({ summary: 'Cadastra um restaurante (tenant) e o proprietário' })
  create(@Body() dto: CreateRestaurantDto) {
    return this.restaurants.create(dto);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lista restaurantes ativos' })
  list(@Query() query: ListRestaurantsQuery) {
    return this.restaurants.list(query);
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Dados do restaurante autenticado' })
  me(@CurrentUser() user: AuthUser) {
    return this.restaurants.me(user);
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({ summary: 'Atualiza dados e precificação da entrega' })
  update(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateRestaurantDto,
  ) {
    return this.restaurants.updateMe(user, dto);
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Get('me/plans')
  @ApiOperation({ summary: 'Lista planos SaaS disponíveis' })
  plans() {
    return this.restaurants.plans();
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Post('me/subscribe')
  @HttpCode(200)
  @ApiOperation({ summary: 'Contrata ou troca o plano SaaS' })
  subscribe(@CurrentUser() user: AuthUser, @Body() dto: SubscribeDto) {
    return this.restaurants.subscribe(user, dto);
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Post('me/subaccount/onboard')
  @ApiOperation({ summary: 'Solicita onboarding de subconta no provedor' })
  onboard(@CurrentUser() user: AuthUser) {
    return this.restaurants.onboard(user);
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Get('me/members')
  @ApiOperation({ summary: 'Lista a equipe do restaurante' })
  members(@CurrentUser() user: AuthUser) {
    return this.restaurants.listMembers(user);
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Post('me/members')
  @ApiOperation({ summary: 'Cadastra um funcionário (OWNER/MANAGER)' })
  createMember(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateMemberDto,
  ) {
    return this.restaurants.createMember(user, dto);
  }

  @Roles('RESTAURANT')
  @ApiBearerAuth()
  @Delete('me/members/:memberId')
  @ApiOperation({ summary: 'Desativa um funcionário (somente OWNER)' })
  deactivateMember(
    @CurrentUser() user: AuthUser,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
  ) {
    return this.restaurants.deactivateMember(user, memberId);
  }

  @Public()
  @Post(':id/login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Login de restaurante por id (equipe)' })
  login(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: LoginDto,
  ): Promise<AuthSession> {
    return this.auth.loginRestaurant(id, dto);
  }

  @Public()
  @Get(':rid/menu')
  @ApiOperation({ summary: 'Cardápio público, agrupado por categoria' })
  menu(@Param('rid', new ParseUUIDPipe()) rid: string) {
    return this.restaurants.getMenu(rid);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Detalhe público do restaurante' })
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.restaurants.getPublic(id);
  }
}
