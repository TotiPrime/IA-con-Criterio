# language: es
@backend @caja-negra @bdd
Característica: Pruebas de Caja Negra sobre la API REST del Backend
  Como usuario o cliente externo del sistema
  Quiero interactuar con el Backend únicamente mediante peticiones HTTP y JSON
  Para verificar sus reglas de negocio, respuestas y manejo de errores sin conocer el código interno

  Antecedentes:
    Dado que el servicio Backend está ejecutándose como proceso independiente

  Escenario: Verificar disponibilidad del servidor Backend
    Cuando consulto el endpoint GET "/api/health" del Backend
    Entonces la respuesta HTTP tiene código 200 y estado "ok"

  Esquema del escenario: Clasificación de consultas al asistente vía HTTP
    Cuando envío una petición POST a "/api/knowledge/reply" con la pregunta "<pregunta>"
    Entonces la respuesta HTTP tiene código 200 y asigna el tema "<tema>"

    Ejemplos:
      | pregunta                                                   | tema           |
      | ¿Cómo le hago para bajar el uso de la IA?                  | reducir        |
      | Quiero un plan de 7 días para usar menos IA                | plan           |
      | ¿Cómo programo con ayuda de IA sin depender?               | programar      |
      | ¿Puedo subir los datos personales de mi tarea?             | privacidad     |
      | ¿Cómo compruebo un video viral?                            | desinformacion |

  Escenario: Rechazo de consulta vacía en el asistente (partición inválida)
    Cuando envío una petición POST a "/api/knowledge/reply" con la pregunta "   "
    Entonces la respuesta HTTP tiene código 400

  Escenario: Control de una sola pista por partida en juegos de lógica vía HTTP
    Cuando inicio una partida nueva en el juego de lógica vía HTTP
    Y solicito una pista sin haber realizado un intento previo
    Entonces el Backend no entrega ninguna pista
    Cuando marco un intento realizado y solicito la pista
    Entonces el Backend entrega una pista válida
    Y si solicito otra pista inmediatamente el Backend la rechaza

  Escenario: Comparación de evaluaciones y rechazo de respaldo inválido vía HTTP
    Cuando comparo por HTTP una evaluación inicial de 1/4 con puntajes "1,0,0" y final 3/4 con "2,2,2"
    Entonces el resultado HTTP indica una mejora de 5 puntos y 50 por ciento
    Cuando envío una copia de respaldo con formato inválido al Backend
    Entonces el Backend responde con código 400 indicando respaldo inválido
