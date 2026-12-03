import type {
  ApiAnswerValue,
  ApiComponentField,
  ApiSectionAnswers,
} from '@/domain/notes/interfaces/AssessmentApi';
import {
  answerList,
  answerObject,
  answerRows,
  answerText,
  cellKey,
  isEmptyAnswer,
  OTHER_OPTION,
  OTHER_SUFFIX,
} from '@/domain/notes/noteAnswers';
import {
  formatClockTime,
  formatNumericDate,
  parseIsoDate,
  parseTimeOfDay,
} from '@/utils/dateFormat';

export const EMPTY_ANSWER = '—';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{1,2}:\d{2}/;

export const formatIsoDate = (value: string) =>
  ISO_DATE.test(value) ? formatNumericDate(parseIsoDate(value)) : value;

export const formatTimeText = (value: string) =>
  TIME.test(value) ? formatClockTime(parseTimeOfDay(value)) : value;

const join = (parts: readonly string[]) => parts.filter(Boolean).join(', ');

export function formatAnswer(
  field: ApiComponentField,
  section: ApiSectionAnswers,
  goalNames: Record<string, string> = {}
): string {
  const value: ApiAnswerValue = section[field.key];
  if (isEmptyAnswer(value)) return EMPTY_ANSWER;

  switch (field.type) {
    case 'checkboxes':
    case 'multiselect':
    case 'chips': {
      const other = answerText(section[`${field.key}${OTHER_SUFFIX}`]).trim();
      return join(
        answerList(value).map((option) =>
          option === OTHER_OPTION && other ? `${OTHER_OPTION}: ${other}` : option
        )
      );
    }
    case 'number':
      return field.unit ? `${answerText(value)} ${field.unit}` : answerText(value);
    case 'date':
      return formatIsoDate(answerText(value));
    case 'time':
      return formatTimeText(answerText(value));
    case 'datetime': {
      const { date, time } = answerObject(value);
      return join([
        typeof date === 'string' ? formatIsoDate(date) : '',
        typeof time === 'string' ? formatTimeText(time) : '',
      ]);
    }
    case 'address': {
      const address = answerObject(value);
      const text = (key: string) =>
        typeof address[key] === 'string' ? (address[key] as string) : '';
      return join([
        text('line1'),
        text('line2'),
        text('city'),
        `${text('state')} ${text('zip')}`.trim(),
      ]);
    }
    case 'rating':
      return `${answerText(value)} / ${field.max ?? 5}`;
    case 'acknowledgment':
      return value === true ? 'Acknowledged' : EMPTY_ANSWER;
    case 'signature':
      return 'Signed';
    case 'goals':
      return join(answerList(value).map((id) => goalNames[id] ?? 'Goal'));
    case 'cpt_codes':
      return answerRows(value)
        .map((line) => {
          const code = answerText(line.code);
          const units = answerText(line.units);
          const extra = answerText(line.minutes)
            ? `${answerText(line.minutes)} min`
            : answerText(line.notes);
          return [code, units ? `${units} units` : '', extra].filter(Boolean).join(' · ');
        })
        .join('\n');
    case 'trip': {
      const trip = answerObject(value);
      const points = Array.isArray(trip.points)
        ? trip.points.map((point) => answerText(answerObject(point).label)).filter(Boolean)
        : [];
      const miles = answerText(trip.miles) || answerText(trip.calculated);
      return [points.join(' → '), miles ? `${miles} mi` : ''].filter(Boolean).join(' · ');
    }
    case 'grid': {
      const grid = answerObject(value);
      return (field.rows ?? [])
        .map((row) => {
          if (field.cell === 'single' || !field.cell) {
            const picked = answerText(grid[row]);
            return picked ? `${row}: ${picked}` : '';
          }
          const cells = (field.columns ?? [])
            .map((column) => {
              const cell = answerText(grid[cellKey(row, column)]);
              return cell ? `${column} ${cell}` : '';
            })
            .filter(Boolean);
          return cells.length ? `${row}: ${cells.join(', ')}` : '';
        })
        .filter(Boolean)
        .join('\n');
    }
    case 'table': {
      const table = answerObject(value);
      const columns = field.columns ?? [];
      return (field.rows ?? [])
        .map((row) => {
          const cells = columns
            .map((column, index) => {
              const cell = table[cellKey(row, column)];
              const type = field.column_types?.[index];
              if (type === 'checkbox') return cell === true ? column : '';
              if (type === 'days')
                return answerList(cell).length ? `${column} ${answerList(cell).join(' ')}` : '';
              const text = answerText(cell);
              if (!text) return '';
              const shown =
                type === 'date'
                  ? formatIsoDate(text)
                  : type === 'time'
                    ? formatTimeText(text)
                    : text;
              return `${column} ${shown}`;
            })
            .filter(Boolean);
          return cells.length ? `${row}: ${cells.join(', ')}` : '';
        })
        .filter(Boolean)
        .join('\n');
    }
    default:
      return answerText(value) || EMPTY_ANSWER;
  }
}
