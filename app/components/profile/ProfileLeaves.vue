<!-- إجازاتي: رصيدي (الحلقة: المتبقي)، وسجل طلباتي؛ الصف يفتح الطلب ومن قرّر فيه -->
<template>
  <div class="leaves">
    <section id="leaves" class="card">
      <h3 class="card__title">
        <CalendarDays :size="18" /> رصيد الإجازات
      </h3>
      <div v-if="balance" class="leaves__balance">
        <svg viewBox="0 0 36 36" class="ring" aria-hidden="true">
          <path class="ring__track" :d="RING" />
          <path
            v-if="leftPercent > 0"
            class="ring__left"
            :stroke-dasharray="`${leftPercent}, 100`"
            :d="RING"
          />
          <text x="18" y="18.5" class="ring__value">{{ balance.remaining }}</text>
          <text x="18" y="24" class="ring__unit">يوم متبقٍ</text>
        </svg>
        <dl>
          <div>
            <dt>إجازتي في السنة</dt>
            <dd>{{ daysText(balance.totalAllowance) }}</dd>
          </div>
          <div>
            <dt>استهلكت منذ بداية عقدي</dt>
            <dd>{{ balance.consumedDays ? daysText(balance.consumedDays) : "لا شيء" }}</dd>
          </div>
          <div>
            <dt>المتبقي حتى اليوم</dt>
            <dd class="is-left">{{ daysText(balance.remaining) }}</dd>
          </div>
        </dl>
      </div>
      <p v-else class="leaves__empty">يظهر رصيدك هنا بعد تسجيل عقدك.</p>
    </section>

    <section class="card leaves__history">
      <h3 class="card__title"><History :size="18" /> سجل طلبات الإجازات</h3>
      <div v-if="store.leaveHistory.length" class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>النوع</th>
              <th>من تاريخ</th>
              <th>إلى تاريخ</th>
              <th>المدة</th>
              <th>الحالة</th>
              <th>السبب</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="leave in store.leaveHistory"
              :key="leave.id"
              class="row-link"
              title="عرض الطلب ومن وافق عليه"
              @click="requests.open('leave', leave.id)"
            >
              <td>
                <span :class="['badge', typeBadge(leave.type)]">
                  {{ leaveTypeLabel(leave) }}
                </span>
              </td>
              <td>{{ formatDate(leave.startDate) }}</td>
              <td>{{ formatDate(leave.endDate) }}</td>
              <td>
                {{ leaveDurationText({ ...leave, days: leave.durationDays }) }}
              </td>
              <td>
                <span :class="['badge', requestStatus(leave.status).badge]">
                  {{ requestStatus(leave.status).label }}
                </span>
              </td>
              <td class="text-muted">{{ leave.reason || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="leaves__empty">لم تطلب إجازة بعد.</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { CalendarDays, History } from "lucide-vue-next";
import { useProfileStore } from "@/stores/profile";
import { useRequestsStore } from "@/stores/requests";
import { requestStatus } from "@/utils/requests";
import { daysText, leaveDurationText, leaveTypeLabel } from "@/utils/leaves";

const RING =
  "M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831";

const store = useProfileStore();
const requests = useRequestsStore();
const balance = computed(() => store.data?.hr?.leaveBalance ?? null);
/** الحلقة تمتلئ بما بقي لا بما استُهلك: الرقم داخلها هو المتبقي */
const leftPercent = computed(() =>
  balance.value && balance.value.remaining > 0
    ? Math.min(100, Math.max(0, 100 - balance.value.usagePercentage))
    : 0,
);

const typeBadge = (type: string) => {
  if (type === "annual") return "badge--active";
  if (type === "unpaid") return "badge--pending";
  return "badge--system";
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.leaves {
  display: grid;
  gap: $space-4;

  &__balance {
    @include flex(row, center, flex-start, $space-8);
    flex-wrap: wrap;
    margin-top: $space-4;

    dl {
      flex: 1 1 240px;
      max-width: 420px;
      margin: 0;
    }
    dl > div {
      @include flex(row, center, space-between, $space-3);
      padding: $space-2 0;
      font-size: $font-size-sm;

      & + div {
        border-top: 1px solid $stb-border;
      }
    }
    dt {
      color: $stb-text-muted;
    }
    dd {
      margin: 0;
      font-weight: 600;
      color: $stb-text-primary;

      &.is-left {
        color: $stb-accent;
      }
    }
  }
  &__history {
    min-width: 0;

    .table-responsive {
      margin-top: $space-3;
    }
  }
  &__empty {
    margin: $space-3 0 0;
    font-size: $font-size-sm;
    color: $stb-text-muted;
  }
}

.card__title {
  @include flex(row, center, flex-start, $space-2);

  > svg {
    color: $stb-accent;
    flex-shrink: 0;
  }
}

.ring {
  width: 128px;
  height: 128px;
  flex-shrink: 0;

  &__track,
  &__left {
    fill: none;
    stroke-width: 2.6;
  }
  &__track {
    stroke: $stb-surface-3;
  }
  &__left {
    stroke: $stb-accent;
    stroke-linecap: round;
  }
  &__value,
  &__unit {
    text-anchor: middle;
    font-family: $font-family;
  }
  &__value {
    font-size: 7px;
    font-weight: 600;
    fill: $stb-text-primary;
  }
  &__unit {
    font-size: 3.2px;
    fill: $stb-text-muted;
  }
}
</style>
