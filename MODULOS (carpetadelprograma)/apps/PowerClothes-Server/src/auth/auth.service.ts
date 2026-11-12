import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export const ROLES = ['administrador', 'encargado', 'operador', 'consulta'] as const;
const INACTIVIDAD_MAXIMA_MS = 5 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  crearHash(password: string) {
    if (password.length < 10) throw new BadRequestException('La contraseña debe tener al menos 10 caracteres');
    const sal = randomBytes(16).toString('hex');
    const hash = scryptSync(password, sal, 64).toString('hex');
    return `scrypt:${sal}:${hash}`;
  }

  async iniciarSesion(nombreUsuario: string, password: string, pc?: string) {
    // El usuario se guarda en minúsculas y sin espacios, pero se acepta cualquier
    // combinación de mayúsculas/minúsculas y espacios accidentales al escribir.
    const usuarioBuscado = (nombreUsuario ?? '').trim();
    const usuario = usuarioBuscado
      ? await this.prisma.usuario.findFirst({
          where: { nombreUsuario: { equals: usuarioBuscado, mode: 'insensitive' } },
        })
      : null;
    if (!usuario?.activo || !usuario.passwordHash || !this.verificar(password, usuario.passwordHash)) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }
    const token = randomBytes(32).toString('base64url');
    await this.prisma.sesion.create({
      data: { usuarioId: usuario.id, tokenHash: this.hashToken(token), pc: pc ?? null, expiresAt: this.siguienteExpiracion() },
    });
    return { token, expiraPorInactividadEnHoras: 5, usuario: { id: usuario.id, nombre: usuario.nombre, nombreUsuario: usuario.nombreUsuario, rol: usuario.rol } };
  }

  async cerrarSesion(token: string) {
    await this.prisma.sesion.updateMany({ where: { tokenHash: this.hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async heartbeat(token: string) {
    const hash = this.hashToken(token);
    const sesion = await this.prisma.sesion.updateMany({
      where: { tokenHash: hash, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { lastSeenAt: new Date(), expiresAt: this.siguienteExpiracion() },
    });
    if (sesion.count !== 1) throw new UnauthorizedException('Sesión no válida');
    return { ok: true };
  }

  async sesionesActivas() {
    const limiteActividad = new Date(Date.now() - INACTIVIDAD_MAXIMA_MS);
    const sesiones = await this.prisma.sesion.findMany({
      where: { revokedAt: null, expiresAt: { gt: new Date() } },
      include: { usuario: { select: { id: true, nombre: true, nombreUsuario: true, rol: true } } },
      orderBy: { lastSeenAt: 'desc' },
    });
    return sesiones.map((sesion) => ({
      id: sesion.id, usuario: sesion.usuario, pc: sesion.pc, creadaEn: sesion.createdAt,
      ultimaActividad: sesion.lastSeenAt, activa: sesion.lastSeenAt >= limiteActividad,
    }));
  }

  async sesionActiva(token: string) {
    const sesion = await this.prisma.sesion.findUnique({ where: { tokenHash: this.hashToken(token) }, include: { usuario: true } });
    if (!sesion || sesion.revokedAt || sesion.expiresAt <= new Date() || !sesion.usuario.activo) throw new UnauthorizedException('Sesión no válida');
    await this.prisma.sesion.update({ where: { id: sesion.id }, data: { lastSeenAt: new Date(), expiresAt: this.siguienteExpiracion() } });
    return sesion.usuario;
  }

  private verificar(password: string, almacenado: string) {
    const [, sal, hash] = almacenado.split(':');
    if (!sal || !hash) return false;
    const calculado = scryptSync(password, sal, 64).toString('hex');
    const esperado = Buffer.from(hash, 'hex');
    const recibido = Buffer.from(calculado, 'hex');
    return esperado.length === recibido.length && timingSafeEqual(esperado, recibido);
  }

  private hashToken(token: string) { return createHash('sha256').update(token).digest('hex'); }

  private siguienteExpiracion() { return new Date(Date.now() + INACTIVIDAD_MAXIMA_MS); }
}
