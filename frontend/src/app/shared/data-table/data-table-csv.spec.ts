import { tableToCsv } from './data-table-csv';

describe('tableToCsv', () => {
  it('writes the words on the screen, as safe text', () => {
    const column = (id: string, header: string, text?: (value: string) => string) => ({
      id,
      accessorFn: () => null,
      columnDef: { header, meta: { text } },
    });
    const row = (values: Record<string, unknown>) => ({ getValue: (id: string) => values[id] });
    const table = {
      getVisibleLeafColumns: () => [
        column('name', 'Name'),
        column('method', 'Method', (value) => value.toUpperCase()),
        column('amount', 'Amount'),
        { id: 'actions', columnDef: { header: 'Actions' } },
      ],
      getSortedRowModel: () => ({
        rows: [
          row({ name: '=SUM(1), "x"', method: 'cash', amount: 20.2 }),
          row({ name: 'سارة', method: null, amount: undefined }),
        ],
      }),
    };
    expect(tableToCsv(table as never).split('\r\n')).toEqual([
      'Name,Method,Amount',
      '"\'=SUM(1), ""x""",CASH,20.2',
      'سارة,,',
    ]);
  });
});
