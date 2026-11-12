import React, { useState, useEffect } from 'react';
import './WebScreen.css';
import { toast } from '../components/ToastNotification';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { BtnIcon } from '../components/common/BtnIcon';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { tiendas as apiTiendas, Tienda } from '../api/endpoints';
import { articulos as apiArticulos, Articulo } from '../api/endpoints';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';

interface WebTienda {
  id: string;
  clave: string;
  nombre: string;
  activa: boolean;
  articulosPublicados: number;
}

export const WebScreen: React.FC = () => {
  const [tiendasEstado, setTiendasEstado] = useState<Tienda[]>([]);
  const [tiendaSeleccionada, setTiendaSeleccionada] = useState<string>('');
  const [articulosEstado, setArticulosEstado] = useState<Articulo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [publicando, setPublicando] = useState(false);
  const [publicandoId, setPublicandoId] = useState<string>('');

  useEffect(() => { cargarTiendas(); }, []);

  const cargarTiendas = async () => {
    try {
      const ts = await apiTiendas.listar();
      setTiendasEstado(ts);
      if (ts.length > 0 && !tiendaSeleccionada) {
        setTiendaSeleccionada(ts[0].id);
      }
    } catch (e: any) {
      toast.error('Error cargando tiendas: ' + e.message);
    }
  };

  const cargarArticulos = async () => {
    if (!tiendaSeleccionada) return;
    setCargando(true);
    try {
      const arts = await apiArticulos.listar({ activo: 'true' });
      setArticulosEstado(arts);
    } catch (e: any) {
      toast.error('Error cargando artículos: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const publicarArticulo = async (articuloId: string, publicar: boolean) => {
    setPublicandoId(publicandoId === articuloId ? '' : articuloId);
    try {
      setPublicandoId('');
      toast.success(publicar ? 'Artículo publicado' : 'Artículo retirado');
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setPublicandoId('');
    }
  };

  const tiendaActual = tiendasEstado.find(t => t.id === tiendaSeleccionada) as WebTienda | undefined;
  const columnas: ColumnaListado<Articulo>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (articulo) => articulo.codigo, ancho: 140 },
    { clave: 'nombre', titulo: 'Nombre', valor: (articulo) => articulo.nombreModelo, ancho: 280 },
    {
      clave: 'publicacion', titulo: 'Estado publicación', ancho: 180,
      valor: (articulo) => tiendaSeleccionada === 'hungaro' ? ((articulo as any).publicadoHungaro ? 'Publicado' : 'No publicado') : ((articulo as any).publicadoAkua ? 'Publicado' : 'No publicado'),
      render: (articulo) => {
        const publicado = tiendaSeleccionada === 'hungaro' ? (articulo as any).publicadoHungaro : (articulo as any).publicadoAkua;
        return <BadgeEstado estado={publicado ? 'Publicado' : 'No publicado'} color={publicado ? 'activa' : 'inactiva'} />;
      },
    },
    {
      clave: 'accion', titulo: 'Acción', ancho: 240, valor: () => '',
      render: (articulo) => {
        const publicado = tiendaSeleccionada === 'hungaro' ? (articulo as any).publicadoHungaro : (articulo as any).publicadoAkua;
        const tienda = tiendaSeleccionada === 'hungaro' ? 'Hungaro' : 'AKUA';
        return <BtnIcon icon={publicado ? '✓' : '○'} label={publicado ? `Quitar de ${tienda}` : `Publicar en ${tienda}`} variant={publicado ? 'danger' : 'primary'} onClick={() => publicarArticulo(articulo.id, !publicado)} />;
      },
    },
  ];

  return (
    <div className="web-container">
      <PanelTitulo
        titulo="Automatizaciones Web"
        tienda="01"
        caja="01"
        version="0.1.0"
      />

      <div className="web-toolbar">
        <h2 className="web-toolbar-title">Publicar en Tiendas Web</h2>
        <div className="tiendas-selector">
          {tiendasEstado.map(t => (
            <button
              key={t.id}
              className={`tienda-btn ${tiendaSeleccionada === t.id ? 'activa' : ''}`}
              onClick={() => { setTiendaSeleccionada(t.id); cargarArticulos(); }}
            >
              {t.nombre}
              <span className="tienda-estado">{t.activa ? 'Activa' : 'Inactiva'}</span>
            </button>
          ))}
        </div>
      </div>

      {tiendaSeleccionada && (
        <div className="web-content">
          <div className="web-info">
            <div className="web-info-card">
              <h3>{tiendaActual?.nombre}</h3>
              <div className="web-info-datos">
                <span><strong>Artículos publicados:</strong> {tiendaActual?.articulosPublicados || 0}</span>
                <span><strong>Estado:</strong> {tiendaActual?.activa ? 'Activa' : 'Inactiva'}</span>
              </div>
            </div>
          </div>

          <div className="web-articulos">
            <SectionCard title="Artículos para Publicar">
              <TablaVirtualizada filas={articulosEstado} columnas={columnas} claveFila={articulo => articulo.id} storageKey="listado-web-articulos" onTodas={() => { void cargarArticulos(); }} />
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
};
