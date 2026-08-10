import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import styled, { css } from 'styled-components';
import { useModalViewportLock } from '../utils/useModalViewportLock';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DEFAULT_MONTH_COUNT = 18;

const pad = (value) => String(value).padStart(2, '0');

const parseDateValue = (value) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
};

const formatDateValue = (date) => (
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
);

const startOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);

const addMonths = (date, amount) => (
  new Date(date.getFullYear(), date.getMonth() + amount, 1)
);

const formatDisplayDate = (value, placeholder) => {
  const date = parseDateValue(value);
  return date
    ? date.toLocaleDateString('zh-TW', { year: 'numeric', month: 'short', day: 'numeric' })
    : placeholder;
};

const getInitialMonth = (startDate, endDate) => (
  startOfMonth(parseDateValue(startDate) || parseDateValue(endDate) || new Date())
);

const buildMonth = (monthDate) => {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return Array.from({ length: firstWeekday + daysInMonth }, (_, index) => {
    if (index < firstWeekday) return null;
    return formatDateValue(new Date(year, month, index - firstWeekday + 1));
  });
};

const formatRangeSummary = (startDate, endDate, startPlaceholder, endPlaceholder) => {
  return `${formatDisplayDate(startDate, startPlaceholder)} → ${formatDisplayDate(endDate, endPlaceholder)}`;
};

const TriggerButton = styled.button`
  width: 100%;
  min-height: 46px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.7rem 0.9rem;
  border: 1px solid #cfd8e3;
  border-radius: 8px;
  background: #f8fbff;
  color: #1f2937;
  text-align: left;
  font-size: var(--font-size-body, 1rem);
  cursor: pointer;

  &:hover {
    background: #eef6ff;
  }
`;

const TriggerLabel = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 0.1rem;
`;

const TriggerCaption = styled.span`
  color: #64748b;
  font-size: 0.75rem;
`;

const TriggerValue = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const TriggerIcon = styled.span`
  flex: 0 0 auto;
  color: #2563eb;
  font-size: 1.25rem;
  line-height: 1;
`;

const PickerBackdrop = styled.div`
  position: fixed;
  inset: 0 0 auto;
  z-index: 2100;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 100vw;
  height: var(--app-viewport-height, 100vh);
  max-width: 100vw;
  max-height: 100dvh;
  min-width: 0;
  min-height: 0;
  padding: calc(0.5rem + env(safe-area-inset-top)) calc(0.5rem + env(safe-area-inset-right))
    calc(0.5rem + env(safe-area-inset-bottom)) calc(0.5rem + env(safe-area-inset-left));
  background: rgba(15, 23, 42, 0.62);
  overflow: hidden;
`;

const PickerPanel = styled.div`
  box-sizing: border-box;
  width: min(520px, calc(100vw - 1rem));
  max-width: 100%;
  height: min(760px, calc(var(--app-viewport-height, 100vh) - 1rem));
  max-height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 18px 50px rgba(15, 23, 42, 0.32);
  color: #172033;

  @media (max-width: 520px) {
    width: 100%;
    height: 100%;
    max-height: 100%;
    border-radius: 12px;
  }
`;

const PickerHeader = styled.div`
  flex: 0 0 auto;
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  padding: 1rem 1rem 0;
  border-bottom: 1px solid #e5e7eb;

  @media (max-width: 520px) {
    padding: 0.75rem 0.75rem 0;
  }

  @media (max-height: 560px) {
    padding-top: 0.5rem;
  }
`;

const HeaderTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  gap: 1rem;
  margin-bottom: 0.85rem;

  @media (max-width: 520px) {
    gap: 0.5rem;
    margin-bottom: 0.6rem;
  }

  @media (max-height: 560px) {
    margin-bottom: 0.4rem;
  }
`;

const PickerTitle = styled.h2`
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1.1rem;

  @media (max-width: 520px) {
    font-size: 1rem;
  }
`;

const CloseButton = styled.button`
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #64748b;
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;

  &:hover {
    background: #f1f5f9;
  }

  @media (max-width: 520px) {
    width: 32px;
    height: 32px;
    font-size: 1.35rem;
  }
`;

const SelectionBar = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: stretch;
  gap: 0.45rem;
  min-width: 0;
  max-width: 100%;
  padding-bottom: 1rem;

  @media (max-width: 520px) {
    gap: 0.25rem;
    padding-bottom: 0.75rem;
  }

  @media (max-height: 560px) {
    padding-bottom: 0.5rem;
  }
`;

const SelectionItem = styled.button`
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  padding: 0.65rem 0.7rem;
  border: 1px solid #dbe3ee;
  border-radius: 9px;
  background: #f8fafc;
  color: #64748b;
  text-align: left;
  cursor: pointer;

  ${({ $active }) => $active && css`
    border-color: #2563eb;
    background: #eff6ff;
    color: #1d4ed8;
    box-shadow: inset 0 0 0 1px #2563eb;
  `}

  @media (max-width: 520px) {
    padding: 0.55rem 0.5rem;
  }
`;

const SelectionLabel = styled.span`
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 0.2rem;
  font-size: 0.72rem;
  font-weight: 600;

  @media (max-width: 520px) {
    font-size: 0.65rem;
  }
`;

const SelectionValue = styled.span`
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #172033;
  font-size: 0.95rem;
  font-weight: 700;

  @media (max-width: 520px) {
    font-size: 0.84rem;
  }
`;

const SelectionArrow = styled.span`
  align-self: center;
  flex: 0 0 auto;
  color: #64748b;
  font-size: 1.15rem;

  @media (max-width: 520px) {
    font-size: 0.95rem;
  }
`;

const CalendarViewport = styled.div`
  box-sizing: border-box;
  flex: 1 1 auto;
  width: 100%;
  max-width: 100%;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 0 1rem;
  touch-action: pan-y;

  @media (max-width: 520px) {
    padding: 0 0.5rem;
  }
`;

const MonthSection = styled.section`
  min-width: 0;
  padding: 1rem 0 1.25rem;

  & + & {
    border-top: 1px solid #eef2f7;
  }

  @media (max-width: 520px) {
    padding: 0.75rem 0 1rem;
  }

  @media (max-height: 560px) {
    padding-top: 0.6rem;
    padding-bottom: 0.75rem;
  }
`;

const MonthTitle = styled.h3`
  margin: 0 0 0.7rem;
  color: #1e293b;
  font-size: 1rem;
  font-weight: 700;
`;

const WeekdayGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  width: 100%;
  min-width: 0;
  margin-bottom: 0.25rem;
  color: #94a3b8;
  font-size: 0.72rem;
  font-weight: 700;
  text-align: center;
`;

const CalendarGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  width: 100%;
  min-width: 0;
  row-gap: 0.2rem;
`;

const CalendarDay = styled.div`
  position: relative;
  width: 100%;
  min-width: 0;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;

  @media (max-width: 520px) {
    height: 38px;
  }

  @media (max-height: 560px) {
    height: 34px;
  }

  ${({ $inRange }) => $inRange && css`
    &::before {
      position: absolute;
      z-index: 0;
      top: 5px;
      right: 0;
      bottom: 5px;
      left: 0;
      content: '';
      background: #dbeafe;
    }
  `}

  ${({ $isStart }) => $isStart && css`
    &::before {
      left: 50%;
      border-radius: 999px 0 0 999px;
    }
  `}

  ${({ $isEnd }) => $isEnd && css`
    &::before {
      right: 50%;
      border-radius: 0 999px 999px 0;
    }
  `}
`;

const DayButton = styled.button`
  position: relative;
  z-index: 1;
  max-width: 100%;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #334155;
  font-size: 0.9rem;
  line-height: 1;
  cursor: pointer;

  @media (max-width: 520px) {
    width: 32px;
    height: 32px;
    font-size: 0.85rem;
  }

  @media (max-height: 560px) {
    width: 30px;
    height: 30px;
  }

  ${({ $isSelected }) => $isSelected && css`
    background: #1e3a5f;
    color: #fff;
    font-weight: 700;
  `}

  ${({ $isToday, $isSelected }) => $isToday && !$isSelected && css`
    box-shadow: inset 0 0 0 1px #2563eb;
    color: #1d4ed8;
    font-weight: 700;
  `}

  &:hover {
    background: ${({ $isSelected }) => ($isSelected ? '#1e3a5f' : '#eff6ff')};
  }
`;

const PickerFooter = styled.div`
  flex: 0 0 auto;
  box-sizing: border-box;
  min-width: 0;
  padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
  border-top: 1px solid #e5e7eb;
  background: #fff;

  @media (max-width: 520px) {
    padding: 0.6rem 0.75rem calc(0.6rem + env(safe-area-inset-bottom));
  }

  @media (max-height: 560px) {
    padding-top: 0.5rem;
    padding-bottom: calc(0.5rem + env(safe-area-inset-bottom));
  }
`;

const DoneButton = styled.button`
  width: 100%;
  min-height: 48px;
  border: 0;
  border-radius: 9px;
  background: #2563eb;
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;

  @media (max-width: 520px) {
    min-height: 44px;
  }

  @media (max-height: 560px) {
    min-height: 42px;
  }

  &:disabled {
    background: #cbd5e1;
    cursor: not-allowed;
  }

  &:hover:not(:disabled) {
    background: #1d4ed8;
  }
`;

const DateRangePicker = ({
  startDate = '',
  endDate = '',
  onDone,
  title = '選擇日期區間',
  startLabel = '開始日期',
  endLabel = '結束日期',
  buttonLabel = '使用日期區間選擇器',
  requireEndDate = true,
  monthCount = DEFAULT_MONTH_COUNT
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState(startDate || '');
  const [draftEndDate, setDraftEndDate] = useState(endDate || '');
  const [activeField, setActiveField] = useState(
    startDate && !endDate ? 'end' : 'start'
  );
  const [monthStart, setMonthStart] = useState(getInitialMonth(startDate, endDate));

  useModalViewportLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;

    setDraftStartDate(startDate || '');
    setDraftEndDate(endDate || '');
    setActiveField(startDate && !endDate ? 'end' : 'start');
    setMonthStart(getInitialMonth(startDate, endDate));

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, startDate, endDate]);

  const months = useMemo(
    () => Array.from({ length: monthCount }, (_, index) => addMonths(monthStart, index)),
    [monthCount, monthStart]
  );

  const handleDateClick = (dateValue) => {
    if (activeField === 'start' || !draftStartDate) {
      setDraftStartDate(dateValue);
      setDraftEndDate('');
      setActiveField('end');
      return;
    }

    if (dateValue < draftStartDate) {
      setDraftStartDate(dateValue);
      setDraftEndDate('');
      setActiveField('end');
      return;
    }

    setDraftEndDate(dateValue);
  };

  const handleDone = () => {
    if (!draftStartDate || (requireEndDate && !draftEndDate)) return;
    onDone([draftStartDate, draftEndDate || draftStartDate]);
    setIsOpen(false);
  };

  const todayValue = formatDateValue(new Date());
  const doneDisabled = !draftStartDate || (requireEndDate && !draftEndDate);

  return (
    <>
      <TriggerButton type="button" onClick={() => setIsOpen(true)} aria-haspopup="dialog">
        <TriggerLabel>
          <TriggerCaption>{buttonLabel}</TriggerCaption>
          <TriggerValue>{formatRangeSummary(startDate, endDate, startLabel, endLabel)}</TriggerValue>
        </TriggerLabel>
        <TriggerIcon aria-hidden="true">▣</TriggerIcon>
      </TriggerButton>

      {isOpen && typeof document !== 'undefined' && createPortal(
        <PickerBackdrop role="dialog" aria-modal="true" aria-label={title} onClick={() => setIsOpen(false)}>
          <PickerPanel onClick={event => event.stopPropagation()}>
            <PickerHeader>
              <HeaderTop>
                <PickerTitle>{title}</PickerTitle>
                <CloseButton type="button" onClick={() => setIsOpen(false)} aria-label="關閉日期選擇器">
                  &times;
                </CloseButton>
              </HeaderTop>

              <SelectionBar>
                <SelectionItem
                  type="button"
                  $active={activeField === 'start'}
                  onClick={() => setActiveField('start')}
                >
                  <SelectionLabel>{startLabel}</SelectionLabel>
                  <SelectionValue>{formatDisplayDate(draftStartDate, 'Start date')}</SelectionValue>
                </SelectionItem>
                <SelectionArrow aria-hidden="true">→</SelectionArrow>
                <SelectionItem
                  type="button"
                  $active={activeField === 'end'}
                  onClick={() => setActiveField('end')}
                >
                  <SelectionLabel>{endLabel}</SelectionLabel>
                  <SelectionValue>{formatDisplayDate(draftEndDate, 'End date')}</SelectionValue>
                </SelectionItem>
              </SelectionBar>
            </PickerHeader>

            <CalendarViewport>
              {months.map(monthDate => {
                const monthKey = `${monthDate.getFullYear()}-${monthDate.getMonth()}`;
                const monthDays = buildMonth(monthDate);

                return (
                  <MonthSection key={monthKey}>
                    <MonthTitle>
                      {monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </MonthTitle>
                    <WeekdayGrid aria-hidden="true">
                      {WEEKDAYS.map((weekday, index) => <span key={`${weekday}-${index}`}>{weekday}</span>)}
                    </WeekdayGrid>
                    <CalendarGrid>
                      {monthDays.map((dateValue, index) => {
                        if (!dateValue) return <span key={`empty-${monthKey}-${index}`} aria-hidden="true" />;

                        const isStart = dateValue === draftStartDate;
                        const isEnd = dateValue === draftEndDate;
                        const inRange = Boolean(
                          draftStartDate && draftEndDate &&
                          dateValue >= draftStartDate && dateValue <= draftEndDate
                        );

                        return (
                          <CalendarDay
                            key={dateValue}
                            $inRange={inRange}
                            $isStart={isStart && Boolean(draftEndDate)}
                            $isEnd={isEnd && Boolean(draftStartDate)}
                          >
                            <DayButton
                              type="button"
                              $isSelected={isStart || isEnd}
                              $isToday={dateValue === todayValue}
                              aria-label={dateValue}
                              aria-pressed={isStart || isEnd}
                              onClick={() => handleDateClick(dateValue)}
                            >
                              {Number(dateValue.slice(-2))}
                            </DayButton>
                          </CalendarDay>
                        );
                      })}
                    </CalendarGrid>
                  </MonthSection>
                );
              })}
            </CalendarViewport>

            <PickerFooter>
              <DoneButton type="button" disabled={doneDisabled} onClick={handleDone}>
                Done（完成）
              </DoneButton>
            </PickerFooter>
          </PickerPanel>
        </PickerBackdrop>,
        document.body
      )}
    </>
  );
};

export default DateRangePicker;
