import { FC, useCallback, useMemo } from 'react';

import Paper from '@mui/material/Paper';
import { ViewState } from '@devexpress/dx-react-scheduler';
import {
  Scheduler,
  WeekView,
  Appointments,
  DayView,
  ViewSwitcher,
  Toolbar,
} from '@devexpress/dx-react-scheduler-material-ui';

import { startOfWeek, add, getDay } from 'date-fns';
import LocalizedViewSwitcher from './components/view-switcher';

export type Carga = {
  horaInicio: string;
  horaFin: string;
  dia: number;
  lugar: { _id: string; nombre: string; nombreCorto?: string };
  clase: { _id: string; nombre: string };
};

type AgendaProps = {
  carga?: Carga[];
  onClick?: (carga: Carga) => void;
};

/**
 * Días desde el lunes: la carga usa la convención de getDay (0 = domingo,
 * 1 = lunes...) y la agenda muestra semanas de lunes a domingo.
 */
const diasDesdeLunes = (dia: number) => (Number(dia) + 6) % 7;

const Agenda: FC<AgendaProps> = ({ carga, onClick }) => {
  const eventos = useMemo(() => {
    // Lunes de la semana actual (misma semana que muestra el Scheduler)
    const lunes = startOfWeek(new Date(), { weekStartsOn: 1 });

    return [...(carga ?? [])]
      .sort(({ dia: a }, { dia: b }) => diasDesdeLunes(a) - diasDesdeLunes(b))
      .map((carga) => {
        const { horaInicio, horaFin, dia, lugar, clase } = carga;
        const [hInicio, mInicio] = horaInicio.split(':').map(Number);
        const [hFin, mFin] = horaFin.split(':').map(Number);
        const dias = diasDesdeLunes(dia);
        return {
          startDate: add(lunes, { days: dias, hours: hInicio, minutes: mInicio || 0 }),
          endDate: add(lunes, { days: dias, hours: hFin, minutes: mFin || 0 }),
          carga,
          title: `${clase?.nombre ?? 'Clase'} · ${lugar?.nombreCorto || lugar?.nombre || ''}`,
        };
      });
  }, [carga]);

  // Si hoy no hay clases, se abre la vista semanal para que se vea la carga
  const hayClasesHoy = useMemo(
    () => (carga ?? []).some(({ dia }) => Number(dia) === getDay(new Date())),
    [carga]
  );

  const handleAppointmentClick = useCallback(({ data }: {
    target: HTMLElement;
    data: (typeof eventos)[0];
  }) => {
    const { carga } = data;
    onClick!(carga);
  }, [onClick]);

  return (
    <Paper>
      <Scheduler data={eventos} height={460} firstDayOfWeek={1} locale="es-ES">
        <ViewState defaultCurrentViewName={hayClasesHoy ? 'Day' : 'Week'} />
        <WeekView startDayHour={6} endDayHour={24} />
        <DayView startDayHour={6} endDayHour={24} />
        <Appointments
          appointmentComponent={({ children, ...props }) => (
            <Appointments.Appointment
              {...props}
              onClick={handleAppointmentClick}
            >
              {children}
            </Appointments.Appointment>
          )}
        />
        <Toolbar />
        <ViewSwitcher switcherComponent={LocalizedViewSwitcher} />
      </Scheduler>
    </Paper>
  );
};

Agenda.defaultProps = {
  carga: [],
  onClick: () => {},
};

export default Agenda;
