# Arquitectura y uso a 0 €

- Nada de servicios de pago, pruebas gratuitas que caducan ni planes que pidan
  tarjeta. Usar la app también es gratis.
- Por ahora, sin login, cuentas ni base de datos remota: los datos del usuario
  viven en su dispositivo. Solo se reconsidera si Dionisio decide sincronizar
  dispositivos (issue n.º 5), y entonces se reevalúan el coste 0 € y la
  privacidad.
- La única pieza de servidor es el Worker proxy. No guarda nada, solo acepta
  rutas fijas con parámetros validados y nunca reenvía URL arbitrarias.
- La lógica nueva va en el cliente. El Worker solo crece si un servicio no
  permite CORS.
- Respeta los límites de los servicios gratuitos: en Scryfall, lotes de 75
  cartas, unas 2 peticiones por segundo y caché.
- Antes de añadir una dependencia, explica por qué hace falta y espera el visto
  bueno.
- Si una idea rompe alguna de estas normas, dilo y ofrece la alternativa a 0 €.
