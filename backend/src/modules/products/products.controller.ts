import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { PaginationQuery } from '../../common/utils/pagination.util';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('Catálogo (restaurante)')
@ApiBearerAuth()
@Roles('RESTAURANT')
@Controller('restaurants/me/products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista produtos do restaurante autenticado' })
  list(@CurrentUser() user: AuthUser, @Query() query: PaginationQuery) {
    return this.products.list(user.restaurantId as string, query);
  }

  @Post()
  @ApiOperation({ summary: 'Cria produto no cardápio' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProductDto) {
    return this.products.create(user.restaurantId as string, dto);
  }

  @Put(':pid')
  @ApiOperation({ summary: 'Atualiza produto (idempotente)' })
  updatePut(
    @CurrentUser() user: AuthUser,
    @Param('pid', new ParseUUIDPipe()) pid: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(user.restaurantId as string, pid, dto);
  }

  @Patch(':pid')
  @ApiOperation({ summary: 'Atualiza produto parcialmente' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('pid', new ParseUUIDPipe()) pid: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(user.restaurantId as string, pid, dto);
  }

  @Delete(':pid')
  @ApiOperation({ summary: 'Inativa produto (soft delete)' })
  deactivate(
    @CurrentUser() user: AuthUser,
    @Param('pid', new ParseUUIDPipe()) pid: string,
  ) {
    return this.products.deactivate(user.restaurantId as string, pid);
  }
}
