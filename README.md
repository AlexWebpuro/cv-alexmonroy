# CV online · Alexander Monroy

CV bilingüe (español e inglés) de Alexander Monroy, desarrollador WordPress y E-commerce.
Se publica en **https://cv.alexmonroy.com** y cada versión queda guardada en el historial de este repo.

## Cómo actualizar el CV

1. Edita **`content/cv.json`**: textos en español (`es`), inglés (`en`) y proyectos (`projects`).
2. Haz commit y push a `main`.
3. GitHub Actions construye el sitio, genera los PDF y sube todo por FTP.

## Qué se genera (`dist/`)

| Archivo | Qué es |
|---|---|
| `index.html` | CV web en español |
| `en/index.html` | CV web en inglés |
| `Alexander-Monroy-CV-ES.pdf` / `-EN.pdf` | PDF para descargar |
| `img/` | Capturas de los proyectos, descargadas desde alexmonroy.com en cada build |

### Por qué el PDF es distinto de la web

Los filtros automáticos de los reclutadores (ATS) leen mejor un documento sencillo. Por eso el PDF:

- es texto real (se puede seleccionar y copiar), sin imágenes ni íconos;
- usa una sola columna, sin tablas, y deja el contacto en el cuerpo, no en el encabezado;
- usa títulos estándar: *Experiencia profesional / Work Experience*, *Habilidades técnicas / Technical Skills*, *Educación / Education*;
- repite las palabras clave de las ofertas de trabajo: WordPress, WooCommerce, Shopify, PHP, etc.

La web, en cambio, es la versión visual con capturas para los humanos.

## Trabajar en local

```bash
npm install
npx playwright install chromium
npm run build
npm run preview   # abre dist/ en http://localhost:3000
```

Para usar imágenes propias en vez de descargarlas, guárdalas como `assets/img/<slug-del-proyecto>.webp`
(por ejemplo `assets/img/wuuff-puppy.webp`).

## Despliegue

`.github/workflows/deploy.yml` usa estos secrets del repo:

- `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`
- `FTP_SERVER_DIR` (opcional): carpeta destino en el servidor; termina en `/`. Por defecto es `./`.
