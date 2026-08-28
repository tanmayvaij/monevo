import calendar
from datetime import datetime
def add_months(sourcedate, months):
    month = sourcedate.month - 1 + months
    year = sourcedate.year + month // 12
    month = month % 12 + 1
    day = min(sourcedate.day, calendar.monthrange(year, month)[1])
    return datetime(year, month, day, sourcedate.hour, sourcedate.minute, sourcedate.second, sourcedate.microsecond, tzinfo=sourcedate.tzinfo)

print("Aug 27 + 1:", add_months(datetime(2026, 8, 27), 1))
print("Aug 8 + 1:", add_months(datetime(2026, 8, 8), 1))
print("Jan 8 + 1:", add_months(datetime(2026, 1, 8), 1))

