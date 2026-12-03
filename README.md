# Capital Financial Hub — Demo

Demo de conciliación de ingresos (bancos BCP/BN ↔ SAP) para Capital Center. Datos 100% ficticios; SAP y bancos simulados.

**Páginas:**
- `/` — demo de conciliación de ingresos.
- `/tablero-gestion.html` — demo del tablero de gestión (ocupación, vencimientos, comportamiento de pago, gastos comunes, resumen con IA). Archivo en `public/tablero-gestion.html`.

**Stack:** HTML + CSS + JavaScript (sin framework), servido con Vite y nginx.

```bash
npm install
npm run dev
```

**Deploy (Coolify):** Build Pack = Dockerfile, puerto 80.
