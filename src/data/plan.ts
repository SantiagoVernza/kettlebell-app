// =====================================================================
//  PLAN DE ENTRENAMIENTO CON KETTLEBELL
//  Este archivo contiene solo datos: puedes editarlo sin tocar la lógica.
//  Tiempos en segundos, pesos en kg (peso total de la kettlebell).
// =====================================================================
import type { Plan } from './types';

export const PLAN: Plan = {
  // Lunes de la semana 1 del ciclo.
  inicio: '2026-12-14',

  equipo: {
    base: 12,
    discos: [
      { kg: 2, cantidad: 5 },
      { kg: 1, cantidad: 1 },
      { kg: 0.5, cantidad: 2 },
    ],
  },


  // 0 = domingo, 1 = lunes ... 6 = sábado
  semanaTipo: {
    1: 'A',
    2: 'C',
    3: 'B',
    4: 'M',
    5: 'A',
    6: 'CL',
    0: 'descanso',
  },

  // Sesiones de fuerza o acondicionamiento por semana (la movilidad y la C ligera suman aparte).
  metaSemanal: 4,

  ciclo: [
    { semana: 1, enfoque: 'Adaptación', detalle: 'RPE 6: te sobran 3 o 4 repeticiones' },
    { semana: 2, enfoque: 'Adaptación', detalle: 'RPE 6: te sobran 3 o 4 repeticiones' },
    { semana: 3, enfoque: 'Más exigencia', detalle: 'RPE 7 a 8: se aplican las subidas de carga', subidas: true },
    { semana: 4, enfoque: 'Más exigencia', detalle: 'RPE 7 a 8: se aplican las subidas de carga', subidas: true },
    { semana: 5, enfoque: 'Descarga', detalle: 'Una serie menos por ejercicio; Sesión C con menos peso', descarga: true },
  ],

  descarga: { seriesMenos: 1, pesoMenosPct: 10 },

  intervalosC: [90, 75, 60],
  escaladoresC: [20, 24, 30],

  calentamiento: [
    { nombre: 'Círculos de cadera', segundos: 60, indicacion: 'Manos en la cintura, círculos amplios en ambos sentidos' },
    { nombre: 'Aperturas de pecho', segundos: 60, indicacion: 'Abre los brazos atrás y junta las escápulas' },
    { nombre: '10 bisagras contra la pared', segundos: 50, indicacion: 'De espaldas a la pared, a 15 cm: lleva los glúteos atrás hasta tocarla' },
    { nombre: '5 sentadillas sin peso', segundos: 30, indicacion: 'Lentas, talones apoyados' },
    { nombre: 'Sentadilla profunda', segundos: 60, indicacion: 'Quédate abajo respirando tranquilo' },
  ],

  enfriamiento: [
    { nombre: 'Estiramiento de isquiotibiales', segundos: 30, porLado: true, indicacion: 'Pierna estirada, cadera atrás, espalda larga' },
    { nombre: 'Estiramiento de flexores de cadera', segundos: 30, porLado: true, indicacion: 'Rodilla atrás en el suelo, aprieta el glúteo' },
    { nombre: 'Respiración lenta', segundos: 120, indicacion: 'Inhala 4 s, exhala 6 s' },
  ],

  ejercicios: {
    goblet: {
      id: 'goblet',
      nombre: 'Sentadilla goblet',
      plural: 'sentadillas goblet',
      unidad: 'reps',
      progresion: 'fija',
      escalones: [16, 18, 20, 22, 24],
      figuras: ['goblet_top', 'goblet'],
      tecnica: {
        pasos: [
          'Kettlebell agarrada por el asa frente al pecho, codos pegados.',
          'Pies algo más anchos que la cadera.',
          'Baja llevando la cadera atrás y abajo hasta que los codos toquen por dentro de las rodillas.',
        ],
        error: 'Talones que se levantan o rodillas que se cierran.',
      },
    },
    pesoMuerto: {
      id: 'pesoMuerto',
      nombre: 'Peso muerto con kettlebell',
      plural: 'pesos muertos',
      inactivo: true,
      unidad: 'reps',
      progresion: 'fija',
      escalones: [16, 18, 20, 22, 24],
      figuras: ['dl_bottom', 'dl_top'],
      tecnica: {
        pasos: [
          'Kettlebell en el suelo entre los pies; cadera atrás, rodillas algo dobladas, espalda plana.',
          'Sube empujando el suelo y apretando glúteos hasta quedar derecho.',
          'Baja llevando primero la cadera atrás.',
        ],
        error: 'Redondear la espalda o echarse hacia atrás arriba.',
      },
    },
    pressSuelo: {
      id: 'pressSuelo',
      nombre: 'Press de pecho en el suelo',
      unidad: 'reps',
      porLado: 'brazo',
      progresion: 'fija',
      escalones: [12, 14, 16, 20],
      figuras: ['floor_bottom', 'floor_top'],
      tecnica: {
        pasos: [
          'Acostado boca arriba, rodillas dobladas y pies apoyados.',
          'Kettlebell en una mano a la altura del pecho, con el codo apoyado en el suelo a unos 45° del cuerpo.',
          'Empuja hasta extender el brazo y baja despacio hasta que el codo toque el suelo.',
        ],
        error: 'Rebotar el codo contra el suelo o dejar que la muñeca se doble hacia atrás.',
      },
    },
    thruster: {
      id: 'thruster',
      nombre: 'Thruster con kettlebell',
      plural: 'thrusters',
      unidad: 'reps',
      progresion: 'fija',
      escalones: [14, 16, 20],
      figuras: ['thruster_bottom', 'thruster_top'],
      tecnica: {
        pasos: [
          'Kettlebell agarrada por los lados del asa, frente al pecho.',
          'Baja en sentadilla goblet.',
          'Al subir, aprovecha el impulso de las piernas para empujar la kettlebell por encima de la cabeza hasta extender los brazos.',
          'Bájala al pecho y repite.',
        ],
        error: 'Arquear la espalda al empujar arriba: mantén glúteos y abdomen apretados.',
      },
    },
    escaladores: {
      id: 'escaladores',
      nombre: 'Escaladores',
      plural: 'escaladores',
      unidad: 'reps',
      pesoCorporal: true,
      alternaPiernas: true,
      progresion: 'reps',
      figuras: ['climber_near', 'climber_far'],
      tecnica: {
        pasos: [
          'Posición de flexión alta, con las manos bajo los hombros.',
          'Lleva una rodilla hacia el pecho y alterna rápido.',
          'La cadera queda a la altura de los hombros.',
        ],
        error: 'Subir la cadera o apoyar todo el peso en los pies.',
      },
    },
    flexiones: {
      id: 'flexiones',
      nombre: 'Flexiones',
      plural: 'flexiones',
      unidad: 'reps',
      pesoCorporal: true,
      progresion: 'reps',
      figuras: ['pushup_top', 'pushup_bottom'],
      tecnica: {
        pasos: [
          'Manos algo más anchas que los hombros, cuerpo recto.',
          'Baja hasta 5 a 10 cm del suelo con los codos a unos 45°.',
          'Si no salen, manos en una superficie elevada o rodillas al suelo.',
        ],
        error: 'Caderas caídas o elevadas.',
      },
    },
    remo: {
      id: 'remo',
      nombre: 'Remo a una mano',
      unidad: 'reps',
      porLado: 'lado',
      progresion: 'fija',
      escalones: [12, 14, 16, 18, 20],
      figuras: ['row'],
      tecnica: {
        pasos: [
          'Un pie adelante y otro atrás, mano libre en una silla o mesa, espalda plana.',
          'Tira hacia la cadera con el codo pegado.',
          'Baja en dos segundos.',
        ],
        error: 'Girar el tronco.',
      },
    },
    plancha: {
      id: 'plancha',
      nombre: 'Plancha',
      unidad: 'tiempo',
      pesoCorporal: true,
      progresion: 'tiempo',
      escalonesTiempo: [30, 45, 60],
      figuras: ['plank'],
      tecnica: {
        pasos: [
          'Antebrazos en el suelo, codos bajo los hombros.',
          'Cuerpo recto de la cabeza a los talones.',
          'Glúteos y abdomen apretados, respirando.',
        ],
        error: 'Hundir la zona lumbar.',
      },
    },
    curl: {
      id: 'curl',
      nombre: 'Curl de bíceps',
      unidad: 'reps',
      progresion: 'doble',
      escalones: [12, 13, 14, 15, 16],
      figuras: ['curl_down', 'curl_up'],
      tecnica: {
        pasos: [
          'Kettlebell agarrada por los lados del asa.',
          'Codos pegados al cuerpo.',
          'Sube hasta el pecho y baja en 2 o 3 segundos.',
        ],
        error: 'Balancear el cuerpo.',
      },
    },
    triceps: {
      id: 'triceps',
      nombre: 'Extensión de tríceps sobre la cabeza',
      unidad: 'reps',
      progresion: 'doble',
      escalones: [12, 13, 14, 15, 16],
      figuras: ['tri_top', 'tri_bottom'],
      tecnica: {
        pasos: [
          'Kettlebell por los lados del asa, brazos arriba.',
          'Baja detrás de la cabeza doblando solo los codos.',
          'Extiende hasta arriba.',
        ],
        error: 'Abrir los codos.',
        nota: 'Si molesta el codo, cámbiala por flexiones diamante.',
      },
    },
    rumano: {
      id: 'rumano',
      nombre: 'Peso muerto rumano',
      unidad: 'reps',
      progresion: 'fija',
      escalones: [12, 14, 16, 18, 20],
      figuras: ['rdl_top', 'rdl_bottom'],
      tecnica: {
        pasos: [
          'Kettlebell en una mano frente a los muslos, rodillas algo dobladas.',
          'Cadera atrás con la espalda neutra hasta sentir el estiramiento de los isquiotibiales.',
          'Vuelve apretando glúteos.',
        ],
        error: 'Redondear la espalda.',
      },
    },
    press: {
      id: 'press',
      nombre: 'Press a una mano',
      unidad: 'reps',
      porLado: 'brazo',
      progresion: 'fija',
      escalones: [12, 13, 14, 15, 16],
      repsEvaluacion: 15,
      figuras: ['press_rack', 'press_top'],
      tecnica: {
        pasos: [
          'Kettlebell en posición de rack: en el hombro, codo bajo la muñeca.',
          'Glúteos y abdomen apretados.',
          'Empuja hasta extender el codo.',
        ],
        error: 'Arquear la espalda.',
      },
    },
    zancada: {
      id: 'zancada',
      nombre: 'Zancada estática',
      unidad: 'reps',
      porLado: 'pierna',
      progresion: 'fija',
      escalones: [12, 14, 16],
      figuras: ['split'],
      tecnica: {
        pasos: [
          'Un pie adelante y otro atrás, kettlebell en una mano.',
          'Baja la rodilla de atrás casi hasta el suelo con el tronco derecho.',
          'Sube empujando con el pie de adelante.',
        ],
        error: 'Inclinar el tronco o dar un paso muy corto.',
      },
    },
    bottomsUp: {
      id: 'bottomsUp',
      nombre: 'Sostén bottoms-up',
      unidad: 'tiempo',
      porLado: 'brazo',
      progresion: 'tiempo',
      escalones: [12, 16],
      escalonesTiempo: [20, 30, 45, 60],
      pesoTrasTiempo: 16,
      figuras: ['bottoms'],
      tecnica: {
        pasos: [
          'Kettlebell invertida, agarrada por el asa con la base arriba.',
          'Codo a 90° y antebrazo vertical; hombro abajo y atrás.',
          'Aguanta sin mover el cuerpo.',
        ],
        error: 'Compensar con el cuerpo.',
      },
    },
    puente: {
      id: 'puente',
      nombre: 'Puente de glúteo con kettlebell',
      unidad: 'reps',
      progresion: 'fija',
      escalones: [12, 14, 16, 18, 20, 22, 24],
      figuras: ['bridge_down', 'bridge_up'],
      tecnica: {
        pasos: [
          'Boca arriba, rodillas dobladas, kettlebell sobre la cadera sostenida con las dos manos.',
          'Sube la cadera hasta alinear hombros y rodillas.',
          'Aprieta glúteos 2 s arriba y baja controlado.',
        ],
        error: 'Arquear la zona lumbar.',
      },
    },
    swing: {
      id: 'swing',
      nombre: 'Swing de kettlebell',
      plural: 'swings',
      inactivo: true,
      unidad: 'reps',
      progresion: 'fija',
      escalones: [14, 16],
      figuras: ['swing_hinge', 'swing_top'],
      tecnica: {
        pasos: [
          'Bisagra de cadera con la kettlebell entre las piernas, espalda plana.',
          'Extiende la cadera con fuerza: los brazos solo guían.',
          'Arriba quedas derecho, glúteos apretados; deja caer la kettlebell y repite.',
        ],
        error: 'Levantar con los brazos o con la espalda baja.',
      },
    },
  },

  sesiones: {
    A: {
      id: 'A',
      tipo: 'fuerza',
      nombre: 'Sesión A',
      subtitulo: 'Fuerza',
      calentamiento: true,
      enfriamiento: true,
      nota: 'Primero 16 kg para la sentadilla goblet y después 12 kg para todo lo demás.',
      bloques: [
        { tipo: 'normal', item: { ejercicio: 'goblet', series: 3, reps: 10, descanso: [60, 90] } },
        { tipo: 'normal', item: { ejercicio: 'pressSuelo', series: 3, reps: 10, descanso: [60, 90] } },
        { tipo: 'normal', item: { ejercicio: 'flexiones', series: 3, reps: 8, repsMax: 12, descanso: [60, 90] } },
        { tipo: 'normal', item: { ejercicio: 'remo', series: 3, reps: 10, descanso: [60, 90] } },
        { tipo: 'normal', item: { ejercicio: 'plancha', series: 3, segundos: 30, descanso: [45, 60] } },
        {
          tipo: 'superserie',
          descanso: [60, 60],
          items: [
            { ejercicio: 'curl', series: 3, reps: 10, repsMax: 15, descanso: [0, 0] },
            { ejercicio: 'triceps', series: 3, reps: 10, repsMax: 15, descanso: [0, 0] },
          ],
        },
      ],
    },
    B: {
      id: 'B',
      tipo: 'fuerza',
      nombre: 'Sesión B',
      subtitulo: 'Fuerza',
      calentamiento: true,
      enfriamiento: true,
      nota: 'Toda la sesión con 12 kg.',
      aviso: 'Hoy es el único día de bisagra. Si los isquiotibiales siguen adoloridos de días anteriores, salta el peso muerto rumano y el puente de glúteo.',
      bloques: [
        { tipo: 'normal', item: { ejercicio: 'rumano', series: 3, reps: 10, descanso: [60, 90] } },
        { tipo: 'normal', item: { ejercicio: 'press', series: 3, reps: 8, descanso: [60, 90] } },
        { tipo: 'normal', item: { ejercicio: 'zancada', series: 3, reps: 8, descanso: [60, 90] } },
        { tipo: 'normal', item: { ejercicio: 'bottomsUp', series: 3, segundos: 20, descanso: [45, 60] } },
        { tipo: 'normal', item: { ejercicio: 'puente', series: 3, reps: 12, descanso: [60, 60] } },
        { tipo: 'normal', item: { ejercicio: 'remo', series: 3, reps: 10, descanso: [60, 90] } },
        {
          tipo: 'superserie',
          descanso: [60, 60],
          items: [
            { ejercicio: 'curl', series: 3, reps: 10, repsMax: 15, descanso: [0, 0] },
            { ejercicio: 'triceps', series: 3, reps: 10, repsMax: 15, descanso: [0, 0] },
          ],
        },
      ],
    },
    C: {
      id: 'C',
      tipo: 'acondicionamiento',
      nombre: 'Sesión C',
      subtitulo: 'Acondicionamiento',
      calentamiento: true,
      enfriamiento: true,
      minutos: 20,
      pesoDe: 'thruster',
      tandas: [
        { nombre: 'Tanda 1', items: [{ ejercicio: 'thruster', reps: 8 }] },
        { nombre: 'Tanda 2', items: [{ ejercicio: 'flexiones', reps: 6 }, { ejercicio: 'escaladores', reps: 20 }] },
      ],
      cierre: {
        rondasMin: 1,
        rondasMax: 3,
        items: [{ ejercicio: 'plancha', segundos: 30 }, { ejercicio: 'puente', reps: 12 }],
        descanso: 45,
        aviso: 'Si los isquiotibiales están cargados, haz solo la plancha.',
      },
    },
    CL: {
      id: 'CL',
      tipo: 'acondicionamiento',
      nombre: 'Sesión C ligera',
      subtitulo: 'Acondicionamiento suave',
      opcional: true,
      calentamiento: true,
      enfriamiento: true,
      minutos: 10,
      pesoDe: 'thruster',
      tandas: [
        { nombre: 'Tanda 1', items: [{ ejercicio: 'thruster', reps: 6 }] },
        { nombre: 'Tanda 2', items: [{ ejercicio: 'flexiones', reps: 4 }, { ejercicio: 'escaladores', reps: 12 }] },
      ],
    },
    M: {
      id: 'M',
      tipo: 'movilidad',
      nombre: 'Movilidad',
      subtitulo: '10 a 15 minutos',
      calentamiento: false,
      enfriamiento: false,
      items: [
        { nombre: 'Círculos de cadera', segundos: 60, indicacion: 'Círculos amplios en ambos sentidos' },
        { nombre: 'Gato-camello', segundos: 60, indicacion: 'En cuatro apoyos: redondea y arquea la espalda despacio' },
        { nombre: 'Estocada con rotación', segundos: 60, porLado: true, indicacion: 'Gira el tronco hacia la pierna de adelante' },
        { nombre: 'Apertura de pecho en pared', segundos: 60, indicacion: 'Antebrazo en la pared, gira el cuerpo hacia afuera' },
        { nombre: 'Estiramiento de isquiotibiales sentado', segundos: 120, indicacion: 'Piernas estiradas, lleva el pecho hacia los pies' },
        { nombre: 'Respiración', segundos: 120, indicacion: 'Inhala 4 s, exhala 6 s' },
      ],
    },
  },
};
