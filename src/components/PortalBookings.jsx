import { useEffect, useState } from "react";
import { BOOKING_STATUSES, getBookings, getLocalBookings, subscribeBookings, updateBookingStatus } from "../services/bookingService.js";
import { hasFirebase, listenCollection } from "../services/firebaseStore.js";
import { CalendarIcon } from "./Icons.jsx";

export default function PortalBookings() {
  const [rows, setRows] = useState(() => getLocalBookings());

  useEffect(() => {
    getBookings().then((list) => {
      if (list?.length) setRows(list);
    });
    const stopLocal = subscribeBookings(setRows);
    const stopLive = hasFirebase()
      ? listenCollection("bookings", (list) => {
          if (!Array.isArray(list) || !list.length) return;
          setRows([...list].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))));
        })
      : () => {};
    return () => {
      stopLocal();
      stopLive();
    };
  }, []);

  const pending = rows.filter((row) => row.status === "Pendiente").length;

  return (
    <div className="portal-view">
      <div className="view-header">
        <div>
          <h2>Reservas de tratamientos</h2>
          <p>
            Llegan desde la tienda. Confirma, marca hecha o cancela. {pending} pendiente{pending === 1 ? "" : "s"}.
          </p>
        </div>
      </div>
      <div className="portal-section-card">
        <div className="section-card-head">
          <h3>
            <CalendarIcon size={16} /> Agenda
          </h3>
        </div>
        <div className="portal-table-wrap">
          <table className="portal-table table-compact">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tratamiento</th>
                <th>Cliente</th>
                <th>Nota</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>Aún no hay reservas desde la web.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {row.date} {row.time}
                    </td>
                    <td>{row.treatmentTitle}</td>
                    <td>
                      {row.name}
                      <br />
                      {row.phone}
                    </td>
                    <td>{row.notes || "—"}</td>
                    <td>
                      <select
                        value={row.status}
                        onChange={(e) => updateBookingStatus(row.id, e.target.value).then(() => getBookings().then(setRows))}
                      >
                        {BOOKING_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
