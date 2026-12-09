# language: es
@frontend @caja-negra @bdd
Característica: Pruebas de Caja Negra sobre el Frontend Web y Extensión Chrome
  Como usuario final en el navegador
  Quiero acceder a las vistas web y controlar la extensión de pausa desde su interfaz externa
  Para comprobar que la entrega HTTP, los formularios y la extensión funcionan correctamente

  Escenario: Entrega HTTP de páginas principales, estilos y error 404 en el servidor Frontend
    Dado que el servidor Frontend está ejecutándose como proceso independiente
    Cuando solicito las rutas "/index.html", "/practica.html" y "/cuaderno.css"
    Entonces el servidor Frontend responde con código 200 y contenido HTML y CSS válido
    Cuando solicito una ruta inexistente "/no-existe.html"
    Entonces el servidor Frontend responde con código 404

  Escenario: Flujo completo de mensajes en la extensión Chrome (caja negra)
    Dado que la extensión de pausa está cargada con su interfaz de mensajes Chrome
    Cuando envío el mensaje de inicio sin sitios seleccionados
    Entonces la extensión responde con un error de validación
    Cuando envío el mensaje para pausar "chatgpt" y "claude" por 1 minuto
    Entonces la extensión activa la pausa y aplica 2 reglas de bloqueo
    Cuando avanza el reloj 60001 milisegundos y consulto el estado
    Entonces la pausa expira y no quedan reglas activas
