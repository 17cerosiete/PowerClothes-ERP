import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export type UsuarioAutenticado = { id: string; nombre: string; nombreUsuario: string; rol: string };

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): UsuarioAutenticado => {
  return context.switchToHttp().getRequest().usuario as UsuarioAutenticado;
});
