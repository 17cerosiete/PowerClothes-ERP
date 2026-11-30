import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ArticulosController } from './articulos/articulos.controller';
import { CatalogosController } from './catalogos/catalogos.controller';
import { ComprasController } from './compras/compras.controller';
import { PrismaService } from './prisma/prisma.service';
import { ProveedoresController } from './proveedores/proveedores.controller';
import { StockController } from './stock/stock.controller';
import { VentasController } from './ventas/ventas.controller';
import { ClientesController } from './clientes/clientes.controller';
import { UsuariosController } from './usuarios/usuarios.controller';
import { CajasController } from './cajas/cajas.controller';
import { AuditoriaController } from './auditoria/auditoria.controller';
import { CsvController } from './csv/csv.controller';
import { ExportacionesController } from './exportaciones/exportaciones.controller';
import { ConsolaController } from './consola/consola.controller';
import { ConfiguracionController } from './configuracion/configuracion.controller';
import { AutomatizacionesController } from './automatizaciones/automatizaciones.controller';
import { AutomatizacionesService } from './automatizaciones/automatizaciones.service';
import { ComprasDocumentosService } from './compras/compras-documentos.service';
import { ArticulosDocumentosService } from './articulos/articulos-documentos.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { AuthModule } from './auth/auth.module';
import { CajaDiariaController } from './cajas/caja-diaria.controller';
import { ReservasController } from './clientes/reservas.controller';
import { PagosController } from './clientes/pagos.controller';
import { SessionGuard } from './auth/session.guard';
import { EtiquetasService } from './compras/etiquetas.service';
import { TiendasModule } from './tiendas/tiendas.module';
import { DependientesModule } from './dependientes/dependientes.module';
import { FacturacionModule } from './facturacion/facturacion.module';
import { WebController } from './web/web.controller';
import { EtiquetasPlantillasController } from './etiquetas/etiquetas-plantillas.controller';
import { CatalogoController } from './catalogo/catalogo.controller';
import { CatalogoService } from './catalogo/catalogo.service';

@Module({
  imports: [ScheduleModule.forRoot(), AuthModule, TiendasModule, DependientesModule, FacturacionModule],
  controllers: [AppController, CatalogosController, ArticulosController, StockController, ProveedoresController, ComprasController, VentasController, ClientesController, UsuariosController, CajasController, CajaDiariaController, ReservasController, PagosController, AuditoriaController, CsvController, ExportacionesController, ConsolaController, ConfiguracionController, AutomatizacionesController, AuthController, WebController, EtiquetasPlantillasController, CatalogoController],
  providers: [AppService, PrismaService, ComprasDocumentosService, ArticulosDocumentosService, EtiquetasService, AutomatizacionesService, CatalogoService],
})
export class AppModule {}
