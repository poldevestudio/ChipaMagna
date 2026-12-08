# Chipá Magna · Artesanal 🧀🔥
### Primera Maqueta Web Interactiva · Emprendimiento de Chipá Artesanal en CABA

Maqueta web diseñada a medida a partir del branding oficial de **Chipá Magna Artesanal** ([@chipamagna](https://www.instagram.com/chipamagna/)) y la bajada de tono de su dueña: **directa, cálida, descontracturada, artesanal y confiable**.

---

## 🎨 Evolución de Branding & Sistema Visual
Paleta y lenguaje visual construidos directamente desde los sellos originales (`logo-original.jpg` y `ritual-sello.jpg`):

- **Pergamino / Papel artesanal:** `#FDF6E8` y `#F7E9CE` (calidez inmediata, sin blancos fríos).
- **Terracota Horno (Principal):** `#C8431B` / `#A53312` (exacto del aro y la cinta pincelada del sello).
- **Tostado Profundo (Tinta y secciones oscuras):** `#5A1C0A` / `#3A1308`.
- **Dorado Queso (Acento cálido):** `#E5A029` / `#F9D98C`.
- **Tipografías:**
  - `Fraunces` (Display artesanal cálido para títulos y precios).
  - `Caveat` (Manuscrita para frases insignia como *"Ritual para despertar la chipá"* y *"Advertencia: generan felicidad inmediata."*).
  - `Plus Jakarta Sans` (Lectura ágil, limpia y sin fricción en celulares).

---

## ✨ Funcionalidades Incluidas
1. **Hero con Lluvia Animada de Chipás (`js/falling-chipas.js`):**
   - Motor Canvas 2D con sprites reales recortados en PNG transparente (`chipa-sprite-1.png` y `chipa-sprite-2.png`), 3 planos de profundidad, partículas cálidas ascendentes, reacción interactiva al movimiento del mouse y botones lúdicos (*"✨ Más lluvia de chipás"* / *"Pausar fondo"*).
   - Se pausa automáticamente al scrollear fuera del hero y respeta `prefers-reduced-motion`.
2. **Armador de Pedidos Directo a WhatsApp (`#packs`):**
   - Selector `+ / -` de packs con cálculo automático de total estimado y cantidad aproximada de chipás.
   - Modalidad **Envío en CABA** (con selector de barrio) o **Retiro**, formato congelado u horneado y notas personalizadas.
3. **Bloque de Confianza & Ingredientes Reales (`#ingredientes`):**
   - Fotografía editorial de materia prima + explicación transparente de fécula de mandioca, quesos reales, amasado en tandas chicas y aclaración honesta sobre trigo/celiaquía.
4. **Sección Insignia "Ritual para despertar la chipá" (`#ritual`):**
   - Los 4 pasos fieles al flyer oficial + **Timer interactivo de horno (15 / 18 / 20 min)** con mensajes por etapa y campanita suave al finalizar + visor modal del sello original.
5. **Zonas de Entrega Interactivas en CABA + FAQ + Dock Mobile:**
   - Al tocar cualquier barrio se preselecciona automáticamente en el armador de pedido.

---

## ⚙️ Cómo actualizar datos reales (Precios y WhatsApp)
Todo está centralizado al principio de `js/main.js` dentro del objeto `CHIPAMAGNA_CONFIG`:
- `whatsappPhone`: número real en formato `54911XXXXXXXX`.
- `packs`: nombres, pesos, cantidades estimadas y precios actualizados.
