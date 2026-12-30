---
paths:
  - "src/**/*.tsx"
  - "src/**/*.css"
  - "index.html"
  - "public/**"
---

# Diseño: alma de carta y grimorio

- El resultado es una carta de Magic: placa de nombre con pips, ventana de arte,
  línea de tipo, caja de texto y el bracket donde va la fuerza/resistencia.
- El resto es la mesa y el grimorio: fondo oscuro cálido teñido por la identidad
  de color, paneles con borde dorado y rombo, y listas como placas de carta.
- Nada genérico: ni tarjetas blancas, ni degradados de plantilla, ni
  bibliotecas de componentes, ni emojis como iconos. Cada elemento nuevo
  responde a «¿qué sería esto en una carta o en un grimorio?».
- Reutiliza las variables y clases de `src/styles.css` y `ManaPips` antes de
  crear otras. Philosopher para placas y títulos, Crimson Pro para el texto.
- La legibilidad en móvil manda sobre el adorno: buen contraste, foco visible y
  botones principales de 48 px de alto.
- El arte lleva siempre el crédito del artista y © Wizards of the Coast.
- Un cambio visual se mira en el navegador, en móvil y en escritorio, antes de
  entregarlo. Si no se ha podido mirar, se dice.
