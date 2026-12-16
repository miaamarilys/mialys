export const TREATMENTS = [
  {
    id: "servicio-limpieza",
    title: "Limpieza facial profunda con revitalización",
    duration: "80 min",
    price: 50,
    text: "Eliminamos las impurezas que opacan tu piel y la revitalizamos con nutrientes concentrados y fototerapia.",
    fallback: "/productos/natura-chronos-agua-micelar.jpg",
  },
  {
    id: "servicio-madura",
    title: "Tratamiento piel madura",
    duration: "90 min",
    price: 65,
    text: "Disminuye la aparición de arrugas y líneas de expresión, aportando firmeza y luminosidad a la piel.",
    fallback: "/productos/ekos-castanha-manos.jpg",
  },
  {
    id: "servicio-manchas",
    title: "Tratamiento de hiperpigmentación",
    duration: "60 min",
    price: 50,
    text: "Atenúa notablemente las manchas de la piel y ayuda a unificar el tono para un rostro más parejo.",
    fallback: "/productos/ekos-pitanga.jpg",
  },
  {
    id: "servicio-exfoliacion",
    title: "Exfoliación facial o corporal",
    duration: "50 min",
    price: 35,
    text: "Retira células muertas y deja la piel más lisa y receptiva. Ideal como promoción o como paso previo a un tratamiento.",
    fallback: "/productos/ekos-maracuja.jpg",
  },
  {
    id: "servicio-corporal",
    title: "Ritual corporal relajante",
    duration: "70 min",
    price: 45,
    text: "Hidrata y suaviza el cuerpo con un masaje suave, texturas nutritivas y un ambiente cálido de descanso.",
    fallback: "/carrusel/nube.jpg",
  },
];

export const BOOKING_HOURS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"];

export function treatmentById(id) {
  return TREATMENTS.find((item) => item.id === id) || null;
}
