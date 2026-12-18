import { Injectable, OnDestroy } from "@angular/core";
import { Export } from "@models/Export";
import { Observable, Subject, Subscription, takeUntil, timer } from "rxjs";

/** Time between reloads while an export is generating */
export const exportPollingIntervalMilliseconds = 10_000;

/** Tells a page when to reload its exports while any are generating */
@Injectable()
export class ExportPollingService implements OnDestroy {
  private readonly reloadTrigger$ = new Subject<void>();
  private readonly unsubscribe = new Subject<void>();
  private pollingSubscription?: Subscription;

  /** Emits when the exports should be reloaded */
  public get reload$(): Observable<void> {
    return this.reloadTrigger$.asObservable();
  }

  public ngOnDestroy(): void {
    this.stopPolling();
    this.unsubscribe.next();
    this.unsubscribe.complete();
    this.reloadTrigger$.complete();
  }

  /** Call after each load. Schedules a reload if any export is generating */
  public watch(exports: Export[]): void {
    this.stopPolling();
    if (!exports.some((exportModel) => exportModel.isGenerating())) {
      return;
    }

    this.pollingSubscription = timer(exportPollingIntervalMilliseconds)
      .pipe(takeUntil(this.unsubscribe))
      .subscribe(() => this.reloadTrigger$.next());
  }

  /** Cancels the scheduled reload */
  public stopPolling(): void {
    this.pollingSubscription?.unsubscribe();
  }
}
