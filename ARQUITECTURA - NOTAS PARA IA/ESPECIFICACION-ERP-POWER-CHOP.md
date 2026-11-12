# Especificación de arquitectura — Power Chop ERP

## 1. Propósito

Power Chop ERP es un ERP orientado a tienda de moda y retail con enfoque en velocidad, teclado, trazabilidad y escalabilidad. Está pensado para un negocio con catálogo, stock, compras, ventas, logística y automatizaciones.

## 2. Filosofía del sistema

- Extremadamente rápido.
- Orientado al teclado.
- Mínimo número de clics.
- Modular y extensible.
- Preparado para IA y automatización.
- Preparado para multi-tienda.
- Preparado para importar/exportar datos.
- Preparado para crecer durante años.
- El negocio es moda: prendas, tallas, temporadas, grupos, secciones y colores.

## 3. Capas de la solución

### 3.1 Capa servidor

- PostgreSQL como base de datos principal.
- API REST en NestJS.
- Prisma como ORM y capa de persistencia.
- Arquitectura modular por dominios y módulos funcionales.

### 3.2 Capa dominio

- Motor de cálculo interno para:
  - suma/resta
  - multiplicación/división
  - porcentajes
  - IVA
  - sin IVA
  - redondeos
  - descuentos y recargos
- Se utiliza para precios, margen y lógica financiera.

### 3.3 Capa negocio

- Catálogos maestros:
  - grupos
  - secciones
  - colores
  - tipos de talla
  - valores de talla
  - temporadas
- Artículos
- Stock y movimientos
- Compras / proveedores
- Ventas / POS / tickets
- Inventario y auditoría

## 4. Modelo principal de negocio

### 4.1 Artículos

Un artículo representa una referencia comercial de la tienda.

Campos principales:
- codigo
- nombreModelo
- descripcion
- precioCoste
- margenPct
- precioVenta
- ivaPct
- stockActual
- activo
- proveedor
- fotoUrl
- grupo
- seccion
- color
- tipoTalla
- tallaValor
- temporada

### 4.2 Catálogos maestros

Los maestros tienen clave + nombre y se usan para validar y filtrar artículos.

### 4.3 Stock

El stock debe ser trazable. Cada entrada/salida debe quedar registrada como movimiento.

Reglas base:
- cada movimiento afecta al stock actual del artículo
- no puede haber salida con stock insuficiente
- cada movimiento queda registrado con motivo, referencia y fecha
- debe existir auditoría mínima de antes/después

## 5. Dominio funcional sugerido

### Módulo catálogo
- grupos
- secciones
- colores
- temporadas
- tipos de talla
- tallas

### Módulo artículos
- CRUD de artículos
- búsqueda por código, temporada, grupo, sección
- validación de catálogo
- foto y proveedor

### Módulo inventario
- stock actual por artículo
- movimientos de entrada/salida/ajuste
- auditoría de cambios

### Módulo compras
- proveedores
- albaranes
- recepción de mercancía
- relación con stock

### Módulo ventas/POS
- líneas de venta
- tickets
- cobro
- cálculo con IVA y descuentos
- salida de stock

### Módulo consola / automatizaciones
- importación CSV
- exportación
- procesos automáticos
- backups y logs

## 6. Estructura técnica adoptada

Proyecto real en la carpeta:
- MODULOS (carpetadelprograma)

Arquitectura base:
- apps/server-api
- packages/domain
- prisma/
- PostgreSQL local

Tecnologías:
- Node.js + TypeScript
- NestJS
- Prisma
- PostgreSQL
- Vitest para dominio

## 7. Estado actual verificado

Se han dejado funcionando:
- infraestructura base
- PostgreSQL local
- migraciones Prisma
- catálogo maestro
- artículos
- API REST básica
- motor de cálculo del dominio

## 8. Siguiente bloque funcional recomendado

1. Stock y movimientos
2. Compras y proveedores
3. Ventas/POS
4. Automatizaciones, CSV y exportación
5. Multi-tienda y consolidación

## 9. Reglas sobre continuidad

Cuando una IA o un equipo continúe el proyecto, debe seguir este orden:
- catálogo
- artículos
- stock
- compras
- ventas
- POS
- automatizaciones
- multi-tienda

No debe empezar por UI ni prototipos sin tener la capa de negocio base consolidada.

## 10. Recomendación para continuidad

Cualquier IA que retome este proyecto debe:
- revisar este archivo
- respetar PostgreSQL como base de datos primaria
- usar Prisma para persistencia
- mantener la separación de dominio y API
- no improvisar con cambios estructurales sin revisar la arquitectura
- priorizar datos reales del negocio antes que pantallas
