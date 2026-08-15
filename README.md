# Giallo Scores ⚽

Aplicación web de resultados, fixture y tablas de posiciones de fútbol, inspirada en el formato de sitios de consulta rápida de partidos. **Giallo Scores** muestra datos en vivo del fútbol argentino e internacional.

Creado por **Lorenzo Giamborino**.

## Características

- **Fixture** por fecha (con navegación entre fechas).
- **Resultados** recientes de cada liga.
- **Tabla de posiciones** con puntos, partidos jugados, goles, diferencia y forma reciente (V/E/D).
- **Partidos de hoy** y **próximos partidos** en el panel lateral.
- **Ficha de equipo** con últimos resultados y próximos partidos (clic en cualquier partido).
- Múltiples ligas: Liga Profesional Argentina, Primera Nacional, Libertadores, Sudamericana, Premier League, La Liga, Serie A, Bundesliga, y más.
- Diseño oscuro con acento naranja (sin amarillo), responsive.

## Stack

- **Backend**: Node.js (sin dependencias externas, usa el módulo `http` nativo). Actúa como proxy con caché en memoria hacia la API de datos.
- **Frontend**: HTML, CSS y JavaScript vanilla (sin frameworks ni build step).
- **Datos**: [TheSportsDB](https://www.thesportsdb.com/) (API pública gratuita).

## Instalación y uso

No requiere instalar dependencias (el servidor usa solo módulos nativos de Node.js).

```bash
# Requiere Node.js >= 18
node server.js
```

Abrir el navegador en `http://localhost:12000` (o el puerto definido por `PORT`).

## Estructura

```
giallo-scores/
├── server.js            # Servidor proxy + archivos estáticos
├── public/
│   ├── index.html
│   ├── css/styles.css
│   └── js/app.js
├── package.json
└── README.md
```

## API interna

El servidor expone estos endpoints (que a su vez consultan TheSportsDB con caché de 5 min):

| Endpoint | Descripción |
|---|---|
| `/api/leagues` | Lista de ligas destacadas |
| `/api/standings?id=4406&s=2026` | Tabla de posiciones |
| `/api/next?id=4406` | Próximos partidos de la liga |
| `/api/past?id=4406` | Últimos resultados de la liga |
| `/api/round?id=4406&r=5&s=2026` | Partidos de una fecha específica |
| `/api/team?id=135160` | Datos, últimos y próximos partidos de un equipo |
| `/api/seasons?id=4406` | Temporadas disponibles |

## Licencia

MIT © Lorenzo Giamborino

Datos proporcionados por [TheSportsDB](https://www.thesportsdb.com/).
