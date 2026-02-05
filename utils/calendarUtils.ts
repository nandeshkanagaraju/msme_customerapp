
import { Activity } from '../types';

export const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
};

export const getMonthName = (month: number) => {
    return new Date(0, month).toLocaleString('default', { month: 'long' });
};

export const generateCalendarGrid = (year: number, month: number) => {
    const firstDay = new Date(year, month, 1).getDay(); // 0 = Sunday
    const daysInMonth = getDaysInMonth(year, month);

    const grid: (number | null)[] = [];

    // Pad empty days at start
    for (let i = 0; i < firstDay; i++) {
        grid.push(null);
    }

    // Fill days
    for (let i = 1; i <= daysInMonth; i++) {
        grid.push(i);
    }

    return grid;
};

export interface CalendarEvent {
    id: string;
    title: string;
    type: 'start' | 'end' | 'span' | 'disbursement';
    day: number;
    activityId: string;
    disbursementType?: 'lump_sum' | 'tranches';
    paidAmount: number;
    remainingAmount: number;
}

export const getEventsForMonth = (year: number, month: number, activities: Activity[]) => {
    const events: CalendarEvent[] = [];

    activities.forEach(act => {
        const start = new Date(act.startDate);
        const end = new Date(act.endDate);
        const totalCost = act.estimatedCost || 0;

        // Check if activity overlaps this month
        // Classic overlapping interval check: StartA <= EndB && EndA >= StartB
        const monthStart = new Date(year, month, 1);
        const monthEnd = new Date(year, month + 1, 0);

        if (start <= monthEnd && end >= monthStart) {

            // Disbursement markers (Start Date)
            if (start.getMonth() === month && start.getFullYear() === year) {
                let paid = totalCost;
                let remaining = 0;

                if (act.disbursementType === 'tranches' && act.trancheCount && act.trancheCount > 0) {
                    paid = Math.floor(totalCost / act.trancheCount);
                    remaining = totalCost - paid;
                }

                events.push({
                    id: `${act.id}-start`,
                    title: act.name,
                    type: 'disbursement',
                    day: start.getDate(),
                    activityId: act.id,
                    disbursementType: act.disbursementType,
                    paidAmount: paid,
                    remainingAmount: remaining
                });
            }

            // Tranche logic (Simplified: Add extra markers if tranches exist)
            if (act.disbursementType === 'tranches' && act.trancheCount && act.trancheCount > 0) {
                const duration = act.duration; // months
                const interval = Math.floor(duration / act.trancheCount); // Spread evenly
                const trancheAmount = Math.floor(totalCost / act.trancheCount);

                for (let i = 1; i < act.trancheCount; i++) {
                    const trancheDate = new Date(start);
                    trancheDate.setMonth(start.getMonth() + (interval * i));

                    if (trancheDate.getMonth() === month && trancheDate.getFullYear() === year) {
                        // Calculate remaining balance after THIS payment
                        // Total - (Amount * (i + 1))
                        const paidSoFar = trancheAmount * (i + 1);
                        const remaining = Math.max(0, totalCost - paidSoFar);

                        events.push({
                            id: `${act.id}-tranche-${i}`,
                            title: `${act.name} (Tranche ${i + 1})`,
                            type: 'disbursement',
                            day: trancheDate.getDate(),
                            activityId: act.id,
                            disbursementType: 'tranches',
                            paidAmount: trancheAmount,
                            remainingAmount: remaining
                        });
                    }
                }
            }

            // Span Logic for Bars? 
            // For simple calendar, maybe just showing start/disbursement is cleaner than full spanning bars 
            // which get messy in grid. 
            // Let's stick to markers for "Money In" moments as that's key for "Calendar syncing".
        }
    });

    return events;
};
