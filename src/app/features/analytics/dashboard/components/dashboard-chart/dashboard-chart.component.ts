import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import type { ChartData, ChartOptions, ChartType } from 'chart.js';

@Component({
  selector: 'app-dashboard-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BaseChartDirective],
  providers: [provideCharts(withDefaultRegisterables())],
  template: `<canvas baseChart [type]="type()" [data]="data()" [options]="options()"></canvas>`,
  host: { class: 'block h-full w-full' },
})
export class DashboardChartComponent {
  readonly type = input.required<ChartType>();
  readonly data = input.required<ChartData>();
  readonly options = input<ChartOptions>();
}
