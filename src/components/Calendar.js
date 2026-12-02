import React, { useMemo } from 'react';
import Calendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import styled from 'styled-components';
import { pickerDayKey } from '../lib/tz';
import { eventDayKeys } from '../lib/eventDays';
import './Calendar.css';

const CalendarWrapper = styled.div`
  display: flex;
  justify-content: center;
  width: 100%;
`;

function CustomCalendar({ events, activeStartDate, onActiveStartDateChange, onSelectDate }) {
  const dayMap = useMemo(() => {
    const map = new Set();
    for (const ev of events) {
      for (const dayKey of eventDayKeys(ev)) map.add(dayKey);
    }
    return map;
  }, [events]);

  const tileContent = ({ date, view }) => {
    if (view !== 'month') return null;
    if (dayMap.has(pickerDayKey(date))) {
      return <div className="event-dot" />;
    }
    return null;
  };

  return (
    <CalendarWrapper>
      <Calendar
        locale="de-DE"
        onClickDay={(date) => onSelectDate(date)}
        tileContent={tileContent}
        activeStartDate={activeStartDate}
        onActiveStartDateChange={({ activeStartDate: d }) => onActiveStartDateChange(d)}
        value={null}
      />
    </CalendarWrapper>
  );
}

export default CustomCalendar;
