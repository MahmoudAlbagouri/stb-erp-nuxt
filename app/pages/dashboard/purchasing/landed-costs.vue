<!-- pages/dashboard/purchasing/landed-costs.vue — التكاليف الإضافية للمشتريات (شحن، جمارك، تخليص…) -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>تكاليف الشحن والتخليص</h1>
        <p>
          الشحن والجمارك والتخليص تُضاف لتكلفة البضاعة المشتراة فتظهر أرباحك
          الحقيقية
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink to="/dashboard/purchasing" class="btn btn--ghost">
          <ShoppingCart :size="16" />
          <span>فواتير الشراء</span>
        </NuxtLink>
        <button
          v-can="'manage_purchases'"
          class="btn btn--primary"
          @click="openCreate"
        >
          <Plus :size="16" />
          <span>تكاليف جديدة</span>
        </button>
      </div>
    </div>

    <div class="doc-note page-note">
      <Info :size="16" />
      <span>
        اختر فواتير الشراء المعتمدة التي وصلت في الشحنة، وسجّل ما دفعته عليها.
        بعد الاعتماد ترتفع تكلفة أصنافها في المخزون، وما بِيع منها قبل ذلك يذهب
        لتكلفة المبيعات.
      </span>
    </div>

    <div class="doc-tabs">
      <button
        v-for="tab in STATUS_TABS"
        :key="tab.value"
        class="doc-tab"
        :class="{ 'is-active': filters.status === tab.value }"
        @click="setStatus(tab.value)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div class="card doc-filters doc-filters--even">
      <div class="search-bar">
        <Search :size="16" class="search-bar__icon" />
        <input
          v-model.trim="filters.search"
          class="form-input"
          placeholder="رقم المستند أو رقم فاتورة الشراء"
          @keyup.enter="list.load(1)"
        />
      </div>
    </div>

    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <Container :size="44" class="empty-state__icon" />
        <div class="empty-state__title">لا توجد تكاليف مسجّلة</div>
        <div class="empty-state__text">
          سجّل شحن وجمارك شحنتك هنا لتُحسب في تكلفة البضاعة
        </div>
      </div>
    </div>

    <template v-else>
      <div class="card doc-table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الرقم</th>
                <th>فواتير الشراء</th>
                <th>التاريخ</th>
                <th>التكاليف</th>
                <th>التوزيع</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in list.rows.value" :key="row.id">
                <td>
                  <code v-if="row.number" class="doc-code">{{
                    row.number
                  }}</code>
                  <span v-else class="doc-cell__sub">بلا رقم بعد</span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ invoiceNumbers(row) }}</span>
                    <span class="doc-cell__sub">{{ supplierNames(row) }}</span>
                  </div>
                </td>
                <td>
                  <span class="doc-num">{{ formatDate(row.date) }}</span>
                </td>
                <td>
                  <span class="doc-money doc-money--strong">
                    {{ formatCurrency(row.chargesTotal) }}
                  </span>
                </td>
                <td>
                  <span class="doc-cell__sub">{{
                    LANDED_COST_METHOD_LABELS[row.method]
                  }}</span>
                </td>
                <td>
                  <span
                    :class="[
                      'badge',
                      `doc-status--${LANDED_COST_STATUS[row.status].tone}`,
                    ]"
                  >
                    {{ LANDED_COST_STATUS[row.status].label }}
                  </span>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="landed_cost"
                      :entity-id="row.id"
                      :name="row.number ?? 'مسودة'"
                      icon-only
                    />
                    <button
                      v-if="row.status === 'draft'"
                      v-can="'manage_purchases'"
                      class="btn btn--sm btn--ghost btn--icon"
                      title="تعديل"
                      @click="openEdit(row.id)"
                    >
                      <Pencil :size="14" />
                    </button>
                    <button
                      class="btn btn--sm btn--ghost btn--icon"
                      title="عرض"
                      @click="openDetails(row.id)"
                    >
                      <Eye :size="14" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <DocPager
        :total="list.total.value"
        :page="list.page.value"
        :total-pages="list.totalPages.value"
        label="مستند"
        @change="list.load"
      />
    </template>

    <!-- ══ العرض ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="details" class="modal-overlay" @click.self="details = null">
          <div class="modal doc-modal lc-modal">
            <div class="modal__header">
              <h3>
                <Container :size="20" class="doc-modal__icon" />
                تكاليف إضافية {{ details.number ?? "(مسودة)" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="details = null"
              >
                <X :size="20" />
              </button>
            </div>

            <div class="doc-form">
              <div class="doc-info">
                <div class="doc-cell">
                  <span class="doc-cell__sub">التاريخ</span>
                  <span class="doc-num">{{ formatDate(details.date) }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">التوزيع</span>
                  <span>{{ LANDED_COST_METHOD_LABELS[details.method] }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">الحالة</span>
                  <span
                    :class="[
                      'badge',
                      `doc-status--${LANDED_COST_STATUS[details.status].tone}`,
                    ]"
                  >
                    {{ LANDED_COST_STATUS[details.status].label }}
                  </span>
                </div>
              </div>
              <p v-if="details.note" class="doc-hint">{{ details.note }}</p>
              <p v-if="details.status === 'cancelled'" class="doc-hint">
                سبب الإلغاء:
                {{
                  [
                    details.cancelReason
                      ? LANDED_COST_CANCEL_REASON_LABELS[details.cancelReason]
                      : null,
                    details.cancelNote,
                  ]
                    .filter(Boolean)
                    .join(" — ")
                }}
              </p>

              <section class="doc-section">
                <h4 class="doc-section__title">فواتير الشراء</h4>
                <div class="lc-invoices">
                  <NuxtLink
                    v-for="link in details.invoices"
                    :key="link.id"
                    :to="`/dashboard/purchasing?open=${link.invoiceId}`"
                    class="lc-invoices__row"
                  >
                    <code class="doc-code">{{ link.invoice?.number }}</code>
                    <span>{{ link.invoice?.supplier?.name }}</span>
                    <span
                      v-if="link.invoice?.supplierReference"
                      class="doc-cell__sub"
                      >{{ link.invoice.supplierReference }}</span
                    >
                  </NuxtLink>
                </div>
              </section>

              <section class="doc-section">
                <h4 class="doc-section__title">التكاليف</h4>
                <div class="doc-lines" :style="{ '--doc-cols': CHARGE_VIEW_COLS }">
                  <div class="doc-lines__head">
                    <span>البند</span>
                    <span>السداد</span>
                    <span>المبلغ</span>
                    <span>الضريبة</span>
                  </div>
                  <div
                    v-for="charge in details.charges"
                    :key="charge.id"
                    class="doc-lines__row"
                  >
                    <div class="doc-cell">
                      <span class="doc-cell__main">{{
                        LANDED_CHARGE_TYPE_LABELS[charge.type]
                      }}</span>
                      <span
                        v-if="charge.description || charge.reference"
                        class="doc-cell__sub"
                      >
                        {{
                          [charge.description, charge.reference]
                            .filter(Boolean)
                            .join(" · ")
                        }}
                      </span>
                    </div>
                    <div>
                      <span class="doc-lines__label">السداد</span>
                      <span>{{ chargePayer(charge) }}</span>
                    </div>
                    <div>
                      <span class="doc-lines__label">المبلغ</span>
                      <span class="doc-money">{{
                        formatCurrency(charge.amount)
                      }}</span>
                    </div>
                    <div>
                      <span class="doc-lines__label">الضريبة</span>
                      <span class="doc-money">{{
                        formatCurrency(charge.taxAmount)
                      }}</span>
                    </div>
                  </div>
                </div>
              </section>

              <section class="doc-section">
                <h4 class="doc-section__title">نصيب كل صنف</h4>
                <div class="doc-lines" :style="{ '--doc-cols': ALLOC_COLS }">
                  <div class="doc-lines__head">
                    <span>الصنف</span>
                    <span>الفاتورة</span>
                    <span>الكمية</span>
                    <span>نصيبه</span>
                    <span>زيادة تكلفة الوحدة</span>
                  </div>
                  <div v-if="!details.allocations?.length" class="doc-lines__empty">
                    لا يوجد توزيع بعد
                  </div>
                  <div
                    v-for="a in details.allocations"
                    :key="a.id"
                    class="doc-lines__row"
                  >
                    <div class="doc-cell">
                      <span class="doc-cell__main">{{ a.product?.name }}</span>
                      <span class="doc-cell__sub">{{ a.product?.sku }}</span>
                    </div>
                    <div>
                      <span class="doc-lines__label">الفاتورة</span>
                      <code class="doc-code">{{
                        invoiceNumberOf(details, a.invoiceId)
                      }}</code>
                    </div>
                    <div>
                      <span class="doc-lines__label">الكمية</span>
                      <span class="doc-num">{{ formatNumber(a.quantity) }}</span>
                    </div>
                    <div>
                      <span class="doc-lines__label">نصيبه</span>
                      <span class="doc-money doc-money--strong">{{
                        formatCurrency(a.amount)
                      }}</span>
                    </div>
                    <div>
                      <span class="doc-lines__label">زيادة تكلفة الوحدة</span>
                      <span class="doc-money">{{
                        formatNumber(a.unitAmount, 4)
                      }}</span>
                    </div>
                  </div>
                </div>
              </section>

              <div class="doc-totals doc-totals--box">
                <div>
                  <span>التكاليف</span>
                  <span class="doc-money">{{
                    formatCurrency(details.chargesTotal)
                  }}</span>
                </div>
                <div v-if="details.taxTotal > 0">
                  <span>{{
                    details.taxRecoverable
                      ? "ضريبة مدخلات قابلة للاسترداد"
                      : "ضريبة (تدخل في التكلفة)"
                  }}</span>
                  <span class="doc-money">{{
                    formatCurrency(details.taxTotal)
                  }}</span>
                </div>
                <template v-if="details.status !== 'draft' && details.postedAt">
                  <div>
                    <span>أُضيف لتكلفة المخزون</span>
                    <span class="doc-money">{{
                      formatCurrency(details.capitalizedTotal)
                    }}</span>
                  </div>
                  <div v-if="details.expensedTotal > 0">
                    <span>ذهب لتكلفة المبيعات (بضاعة بِيعت)</span>
                    <span class="doc-money">{{
                      formatCurrency(details.expensedTotal)
                    }}</span>
                  </div>
                </template>
                <div class="is-grand">
                  <span>المُوزَّع على الأصناف</span>
                  <span class="doc-money">{{
                    formatCurrency(details.allocatedTotal)
                  }}</span>
                </div>
              </div>

              <div class="modal__footer">
                <button
                  v-if="details.status !== 'cancelled'"
                  v-can="'post_purchases'"
                  type="button"
                  class="btn btn--ghost text-danger"
                  @click="askCancel(details)"
                >
                  <Ban :size="16" />
                  {{ details.status === "draft" ? "إلغاء المسودة" : "إلغاء" }}
                </button>
                <span class="footer-spacer" />
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="details = null"
                >
                  إغلاق
                </button>
                <template v-if="details.status === 'draft'">
                  <button
                    v-can="'manage_purchases'"
                    type="button"
                    class="btn btn--secondary"
                    @click="openEdit(details.id)"
                  >
                    <Pencil :size="16" /> تعديل
                  </button>
                  <button
                    v-can="'post_purchases'"
                    type="button"
                    class="btn btn--primary"
                    @click="showPost = true"
                  >
                    <CheckCheck :size="16" /> اعتماد
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ إدخال / تعديل مسودة ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="modal-overlay" @click.self="closeForm">
          <div class="modal doc-modal lc-modal">
            <div class="modal__header">
              <h3>
                <Container :size="20" class="doc-modal__icon" />
                {{ form.id ? "تعديل مسودة التكاليف" : "تكاليف إضافية جديدة" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeForm"
              >
                <X :size="20" />
              </button>
            </div>

            <form class="doc-form" @submit.prevent="submitForm">
              <div class="doc-grid">
                <div class="form-group">
                  <label>التاريخ *</label>
                  <StbDateInput v-model="form.date" class="form-input" required />
                </div>
                <div class="form-group">
                  <label>طريقة التوزيع على الأصناف</label>
                  <select v-model="form.method" class="form-select">
                    <option
                      v-for="(label, value) in LANDED_COST_METHOD_LABELS"
                      :key="value"
                      :value="value"
                    >
                      {{ label }}
                    </option>
                  </select>
                  <small class="doc-hint">{{ METHOD_HINT[form.method] }}</small>
                </div>
                <div class="form-group doc-grid__full">
                  <label>ملاحظة</label>
                  <input
                    v-model.trim="form.note"
                    class="form-input"
                    maxlength="500"
                    placeholder="اختياري — رقم الشحنة أو البوليصة مثلاً"
                  />
                </div>
              </div>

              <!-- الفواتير -->
              <section class="doc-section">
                <h4 class="doc-section__title">فواتير الشراء في الشحنة</h4>
                <div class="lc-picker">
                  <div class="search-bar">
                    <Search :size="16" class="search-bar__icon" />
                    <input
                      v-model.trim="invoiceSearch"
                      class="form-input"
                      placeholder="ابحث برقم الفاتورة أو رقم فاتورة المورد ثم Enter"
                      @keydown.enter.prevent="searchInvoices"
                    />
                  </div>
                  <button
                    type="button"
                    class="btn btn--secondary"
                    :disabled="searching"
                    @click="searchInvoices"
                  >
                    بحث
                  </button>
                </div>
                <div v-if="invoiceResults.length" class="lc-results">
                  <button
                    v-for="inv in invoiceResults"
                    :key="inv.id"
                    type="button"
                    class="lc-results__row"
                    :disabled="isPicked(inv.id)"
                    @click="pickInvoice(inv.id)"
                  >
                    <code class="doc-code">{{ inv.number }}</code>
                    <span>{{ inv.supplier?.name }}</span>
                    <span class="doc-num">{{ formatDate(inv.invoiceDate) }}</span>
                    <span class="doc-money">{{ formatCurrency(inv.total) }}</span>
                  </button>
                </div>
                <p v-else-if="searched && !searching" class="doc-hint">
                  لا توجد فواتير معتمدة بهذا البحث
                </p>

                <div class="lc-invoices">
                  <div v-if="!form.invoices.length" class="doc-lines__empty">
                    لم تُختر فواتير بعد
                  </div>
                  <div
                    v-for="(inv, index) in form.invoices"
                    :key="inv.id"
                    class="lc-invoices__row"
                  >
                    <code class="doc-code">{{ inv.number }}</code>
                    <span>{{ inv.supplier?.name }}</span>
                    <span class="doc-cell__sub"
                      >{{ inv.lines?.length ?? 0 }} صنف</span
                    >
                    <button
                      type="button"
                      class="btn btn--sm btn--danger btn--icon"
                      title="إزالة"
                      @click="form.invoices.splice(index, 1)"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </div>
                </div>
              </section>

              <!-- التكاليف -->
              <section class="doc-section">
                <div class="section-head">
                  <h4 class="doc-section__title">التكاليف المدفوعة</h4>
                  <button
                    type="button"
                    class="btn btn--sm btn--ghost"
                    :disabled="form.charges.length >= 30"
                    @click="addCharge"
                  >
                    <Plus :size="14" /> بند
                  </button>
                </div>
                <div class="doc-lines" :style="{ '--doc-cols': CHARGE_FORM_COLS }">
                  <div class="doc-lines__head">
                    <span>البند</span>
                    <span>البيان / المرجع</span>
                    <span>المبلغ</span>
                    <span>ضريبة %</span>
                    <span>السداد</span>
                    <span>المورد</span>
                    <span />
                  </div>
                  <div
                    v-for="(charge, index) in form.charges"
                    :key="charge.key"
                    class="doc-lines__row"
                  >
                    <div>
                      <span class="doc-lines__label">البند</span>
                      <select v-model="charge.type" class="form-select">
                        <option
                          v-for="t in LANDED_CHARGE_TYPES"
                          :key="t.value"
                          :value="t.value"
                        >
                          {{ t.label }}
                        </option>
                      </select>
                    </div>
                    <div class="lc-stack">
                      <span class="doc-lines__label">البيان / المرجع</span>
                      <input
                        v-model.trim="charge.description"
                        class="form-input"
                        maxlength="200"
                        placeholder="البيان (اختياري)"
                      />
                      <input
                        v-model.trim="charge.reference"
                        class="form-input"
                        maxlength="100"
                        placeholder="رقم فاتورة الخدمة"
                      />
                    </div>
                    <div>
                      <span class="doc-lines__label">المبلغ</span>
                      <StbNumberInput
                        v-model.number="charge.amount"
                        class="form-input"
                        min="0"
                        :step="moneyStep()"
                        required
                      />
                    </div>
                    <div>
                      <span class="doc-lines__label">ضريبة %</span>
                      <StbNumberInput
                        v-model.number="charge.taxRate"
                        class="form-input"
                        min="0"
                        max="100"
                        step="any"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <span class="doc-lines__label">السداد</span>
                      <select v-model="charge.payment" class="form-select">
                        <option value="credit">آجل على المورد</option>
                        <option
                          v-for="(label, value) in PAYMENT_METHOD_LABELS"
                          :key="value"
                          :value="value"
                        >
                          {{ label }}
                        </option>
                      </select>
                    </div>
                    <div>
                      <span class="doc-lines__label">المورد</span>
                      <select
                        v-if="charge.payment === 'credit'"
                        v-model="charge.supplierId"
                        class="form-select"
                        required
                      >
                        <option value="" disabled>مورد الخدمة...</option>
                        <option
                          v-for="s in store.supplierOptions"
                          :key="s.id"
                          :value="s.id"
                        >
                          {{ s.name }}
                        </option>
                      </select>
                      <span v-else class="doc-cell__sub">مدفوعة الآن</span>
                    </div>
                    <button
                      type="button"
                      class="btn btn--sm btn--danger btn--icon"
                      title="حذف"
                      :disabled="form.charges.length === 1"
                      @click="form.charges.splice(index, 1)"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </div>
                </div>
                <small class="doc-hint">
                  الآجل يُضاف لحساب مورد الخدمة (شركة الشحن أو المخلّص) ويظهر في
                  كشف حسابه، والمدفوع الآن يخرج من الخزينة أو البنك.
                </small>
              </section>

              <!-- التوزيع اليدوي -->
              <section v-if="form.method === 'manual'" class="doc-section">
                <div class="section-head">
                  <h4 class="doc-section__title">نصيب كل سطر</h4>
                  <span
                    class="badge"
                    :class="manualLeft === 0 ? 'badge--success' : 'badge--warning'"
                  >
                    المتبقي للتوزيع: {{ formatCurrency(manualLeft) }}
                  </span>
                </div>
                <div class="doc-lines" :style="{ '--doc-cols': MANUAL_COLS }">
                  <div class="doc-lines__head">
                    <span>الصنف</span>
                    <span>الفاتورة</span>
                    <span>الكمية</span>
                    <span>نصيبه</span>
                  </div>
                  <div v-if="!manualLines.length" class="doc-lines__empty">
                    اختر الفواتير أولاً
                  </div>
                  <div
                    v-for="line in manualLines"
                    :key="line.id"
                    class="doc-lines__row"
                  >
                    <div class="doc-cell">
                      <span class="doc-cell__main">{{ line.name }}</span>
                      <span class="doc-cell__sub">{{ line.sku }}</span>
                    </div>
                    <div>
                      <span class="doc-lines__label">الفاتورة</span>
                      <code class="doc-code">{{ line.invoiceNumber }}</code>
                    </div>
                    <div>
                      <span class="doc-lines__label">الكمية</span>
                      <span class="doc-num">{{ formatNumber(line.quantity) }}</span>
                      <span class="doc-cell__sub">{{ line.unit }}</span>
                    </div>
                    <div>
                      <span class="doc-lines__label">نصيبه</span>
                      <StbNumberInput
                        v-model.number="form.manual[line.id]"
                        class="form-input"
                        min="0"
                        :step="moneyStep()"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="closeForm">
                  إغلاق
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="submitting || !form.invoices.length"
                >
                  حفظ وعرض التوزيع
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model="showPost"
      title="اعتماد التكاليف"
      :message="postMessage"
      confirm-text="اعتماد"
      :loading="acting"
      @confirm="runPost"
    />

    <ConfirmDialog
      v-model="showCancel"
      title="إلغاء التكاليف"
      :message="cancelMessage"
      confirm-text="إلغاء"
      :loading="acting"
      @confirm="runCancel"
    >
      <div class="form-group">
        <label>السبب *</label>
        <select v-model="cancelForm.reason" class="form-select">
          <option value="" disabled>اختر السبب...</option>
          <option
            v-for="r in LANDED_COST_CANCEL_REASONS"
            :key="r.value"
            :value="r.value"
          >
            {{ r.label }}
          </option>
        </select>
      </div>
      <div class="form-group">
        <input
          v-model.trim="cancelForm.note"
          class="form-input"
          maxlength="300"
          :placeholder="
            cancelForm.reason === 'other' ? 'اكتب السبب *' : 'ملاحظة (اختياري)'
          "
        />
      </div>
    </ConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  Ban,
  CheckCheck,
  Container,
  Eye,
  Info,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-vue-next";
import { usePurchasingStore } from "@/stores/purchasing";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import type {
  LandedChargePayload,
  LandedCost,
  LandedCostCharge,
  LandedCostMethod,
  LandedCostStatus,
  PaymentMethod,
  PurchaseInvoice,
} from "@/types/purchasing";
import {
  LANDED_CHARGE_TYPE_LABELS,
  LANDED_CHARGE_TYPES,
  LANDED_COST_CANCEL_REASON_LABELS,
  LANDED_COST_CANCEL_REASONS,
  type LandedChargeType,
} from "@/utils/commerce-reasons";

definePageMeta({ middleware: "auth" });

const store = usePurchasingStore();
const toast = useToast();

const CHARGE_VIEW_COLS = "2fr 1.4fr 1fr 1fr";
const ALLOC_COLS = "2fr 1fr 0.8fr 1fr 1fr";
const CHARGE_FORM_COLS = "1.2fr 1.6fr 1fr 0.7fr 1.1fr 1.3fr 40px";
const MANUAL_COLS = "2fr 1fr 1fr 1fr";

const STATUS_TABS: { value: LandedCostStatus | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "draft", label: "مسودة" },
  { value: "posted", label: "معتمدة" },
  { value: "cancelled", label: "ملغاة" },
];

const METHOD_HINT: Record<LandedCostMethod, string> = {
  value: "الصنف الأغلى يتحمّل أكثر — الأنسب للجمارك والتأمين",
  quantity: "كل وحدة تتحمّل نفس النصيب — الأنسب لأصناف متقاربة الحجم",
  manual: "تحدد بنفسك نصيب كل سطر",
};

const filters = reactive({
  status: "" as LandedCostStatus | "",
  search: "",
});

const list = usePagedList(
  (page) => store.fetchLandedCosts({ ...filters, page }),
  "تعذر تحميل التكاليف",
);

const setStatus = (status: LandedCostStatus | "") => {
  filters.status = status;
  list.load(1);
};

const invoiceNumbers = (row: LandedCost) =>
  (row.invoices ?? [])
    .map((l) => l.invoice?.number)
    .filter(Boolean)
    .join("، ");

const supplierNames = (row: LandedCost) =>
  [
    ...new Set(
      (row.invoices ?? []).map((l) => l.invoice?.supplier?.name).filter(Boolean),
    ),
  ].join("، ");

const invoiceNumberOf = (lc: LandedCost, invoiceId: string) =>
  lc.invoices?.find((l) => l.invoiceId === invoiceId)?.invoice?.number ?? "";

const chargePayer = (charge: LandedCostCharge) =>
  charge.supplier
    ? `آجل — ${charge.supplier.name}`
    : charge.paymentMethod
      ? PAYMENT_METHOD_LABELS[charge.paymentMethod]
      : "";

// ─── العرض ────────────────────────────────────────────────────────────────────
const details = ref<LandedCost | null>(null);

const openDetails = async (id: string) => {
  try {
    details.value = await store.getLandedCost(id);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل المستند"));
  }
};

// ─── النموذج ──────────────────────────────────────────────────────────────────
interface ChargeRow {
  key: number;
  type: LandedChargeType;
  description: string;
  reference: string;
  amount: number | null;
  taxRate: number | null;
  /** credit = آجل على مورد الخدمة */
  payment: PaymentMethod | "credit";
  supplierId: string;
}

let chargeKey = 0;
const newCharge = (type: LandedChargeType = "freight"): ChargeRow => ({
  key: ++chargeKey,
  type,
  description: "",
  reference: "",
  amount: null,
  taxRate: null,
  payment: "credit",
  supplierId: "",
});

const showForm = ref(false);
const submitting = ref(false);
/** الضريبة قابلة للاسترداد (شركة مسجّلة) — يصحّحه السيرفر بعد أول حفظ */
const taxRecoverable = ref(true);
const form = reactive({
  id: "" as string,
  date: "",
  method: "value" as LandedCostMethod,
  note: "",
  invoices: [] as PurchaseInvoice[],
  charges: [] as ChargeRow[],
  manual: {} as Record<string, number | null>,
});

const addCharge = () => form.charges.push(newCharge("customs"));

const resetForm = () => {
  Object.assign(form, {
    id: "",
    date: companyToday(),
    method: "value",
    note: "",
    invoices: [],
    charges: [newCharge()],
    manual: {},
  });
  invoiceSearch.value = "";
  invoiceResults.value = [];
  searched.value = false;
};

const openCreate = () => {
  resetForm();
  showForm.value = true;
};

const openEdit = async (id: string) => {
  try {
    const lc = await store.getLandedCost(id);
    resetForm();
    const invoices = await Promise.all(
      (lc.invoices ?? []).map((l) => store.getInvoice(l.invoiceId)),
    );
    Object.assign(form, {
      id: lc.id,
      date: lc.date,
      method: lc.method,
      note: lc.note ?? "",
      invoices,
      charges: (lc.charges ?? []).map((c) => ({
        key: ++chargeKey,
        type: c.type,
        description: c.description ?? "",
        reference: c.reference ?? "",
        amount: Number(c.amount),
        taxRate: Number(c.taxRate) || null,
        payment: c.supplierId ? "credit" : (c.paymentMethod ?? "cash"),
        supplierId: c.supplierId ?? "",
      })),
      manual: Object.fromEntries(
        (lc.allocations ?? []).map((a) => [a.invoiceLineId, Number(a.amount)]),
      ),
    });
    taxRecoverable.value = lc.taxRecoverable;
    details.value = null;
    showForm.value = true;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل المسودة"));
  }
};

const closeForm = () => {
  showForm.value = false;
};

// اختيار الفواتير
const invoiceSearch = ref("");
const invoiceResults = ref<PurchaseInvoice[]>([]);
const searching = ref(false);
const searched = ref(false);

const searchInvoices = async () => {
  searching.value = true;
  try {
    const res = await store.fetchInvoices({
      status: "posted",
      search: invoiceSearch.value || undefined,
      limit: 8,
    });
    invoiceResults.value = res.data;
    searched.value = true;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر البحث"));
  } finally {
    searching.value = false;
  }
};

const isPicked = (id: string) => form.invoices.some((i) => i.id === id);

const pickInvoice = async (id: string) => {
  if (isPicked(id)) return;
  if (form.invoices.length >= 50) {
    toast.error("الحد 50 فاتورة في المستند الواحد");
    return;
  }
  try {
    form.invoices.push(await store.getInvoice(id));
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الفاتورة"));
  }
};

// التوزيع اليدوي
const manualLines = computed(() =>
  form.invoices.flatMap((inv) =>
    (inv.lines ?? []).map((line) => ({
      id: line.id,
      name: line.product?.name ?? "",
      sku: line.product?.sku ?? "",
      quantity: line.quantity,
      unit: line.unit?.name ?? "",
      invoiceNumber: inv.number ?? "",
    })),
  ),
);

const chargesTarget = computed(() =>
  roundMoney(
    form.charges.reduce((total, c) => {
      const amount = Number(c.amount) || 0;
      const tax = taxRecoverable.value
        ? 0
        : roundMoney((amount * (Number(c.taxRate) || 0)) / 100);
      return total + amount + tax;
    }, 0),
  ),
);

const manualLeft = computed(() =>
  roundMoney(
    chargesTarget.value -
      manualLines.value.reduce(
        (total, line) => total + (Number(form.manual[line.id]) || 0),
        0,
      ),
  ),
);

const chargePayload = (c: ChargeRow): LandedChargePayload => ({
  type: c.type,
  description: c.description || undefined,
  amount: Number(c.amount),
  taxRate: Number(c.taxRate) || 0,
  reference: c.reference || undefined,
  ...(c.payment === "credit"
    ? { supplierId: c.supplierId }
    : { paymentMethod: c.payment }),
});

const submitForm = async () => {
  if (form.charges.some((c) => !(Number(c.amount) > 0))) {
    toast.error("أدخل مبلغ كل بند");
    return;
  }
  if (form.charges.some((c) => c.payment === "credit" && !c.supplierId)) {
    toast.error("اختر مورد الخدمة للبند الآجل");
    return;
  }
  if (form.method === "manual" && manualLeft.value !== 0) {
    toast.error("وزّع التكاليف كاملة على الأسطر");
    return;
  }
  const payload = {
    date: form.date,
    method: form.method,
    note: form.note || undefined,
    invoiceIds: form.invoices.map((i) => i.id),
    charges: form.charges.map(chargePayload),
    allocations:
      form.method === "manual"
        ? manualLines.value
            .map((line) => ({
              invoiceLineId: line.id,
              amount: Number(form.manual[line.id]) || 0,
            }))
            .filter((a) => a.amount > 0)
        : undefined,
  };
  submitting.value = true;
  try {
    const saved = form.id
      ? await store.updateLandedCost(form.id, payload)
      : await store.createLandedCost(payload);
    taxRecoverable.value = saved.taxRecoverable;
    showForm.value = false;
    details.value = await store.getLandedCost(saved.id);
    toast.success("حُفظت المسودة — راجع نصيب كل صنف ثم اعتمد");
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ المسودة"));
  } finally {
    submitting.value = false;
  }
};

// ─── الاعتماد ─────────────────────────────────────────────────────────────────
const showPost = ref(false);
const acting = ref(false);

const postMessage = computed(() =>
  details.value
    ? `اعتماد ${formatCurrency(details.value.allocatedTotal)} يرفع تكلفة الأصناف في المخزون من الآن، ويُسجَّل الآجل على موردي الخدمة. لا يُعدَّل بعد الاعتماد؛ يُلغى بسبب فقط.`
    : "",
);

const runPost = async () => {
  if (!details.value) return;
  acting.value = true;
  try {
    details.value = await store.postLandedCost(details.value.id);
    details.value = await store.getLandedCost(details.value.id);
    showPost.value = false;
    toast.success("تم اعتماد التكاليف");
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الاعتماد"));
  } finally {
    acting.value = false;
  }
};

// ─── الإلغاء (بسبب من القائمة الثابتة) ───────────────────────────────────────
const showCancel = ref(false);
const cancelTarget = ref<LandedCost | null>(null);
const cancelForm = reactive({ reason: "", note: "" });

const cancelMessage = computed(() =>
  cancelTarget.value?.status === "posted"
    ? `إلغاء ${cancelTarget.value.number} يُرجع تكلفة الأصناف كما كانت ويعكس ما سُجّل على الموردين وفي الحسابات.`
    : "إلغاء هذه المسودة.",
);

const askCancel = (lc: LandedCost) => {
  cancelTarget.value = lc;
  Object.assign(cancelForm, { reason: "", note: "" });
  showCancel.value = true;
};

const runCancel = async () => {
  if (!cancelTarget.value) return;
  if (!cancelForm.reason) {
    toast.error("اختر السبب");
    return;
  }
  if (cancelForm.reason === "other" && !cancelForm.note) {
    toast.error("اكتب السبب");
    return;
  }
  acting.value = true;
  try {
    await store.cancelLandedCost(cancelTarget.value.id, {
      reason: cancelForm.reason,
      note: cancelForm.note || undefined,
    });
    showCancel.value = false;
    details.value = null;
    toast.success("تم الإلغاء");
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الإلغاء"));
  } finally {
    acting.value = false;
  }
};

onMounted(() => {
  store.fetchSupplierOptions().catch(() => {});
  list.load(1);
});
</script>

<style lang="scss" scoped>
.page-note {
  margin-bottom: $space-4;
}

.modal.lc-modal {
  max-width: 1040px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: $space-2 $space-4;
}

.footer-spacer {
  flex: 1;
}

.lc-picker {
  display: flex;
  gap: $space-2;
  margin-bottom: $space-2;

  .search-bar {
    flex: 1;
  }
}

.lc-results,
.lc-invoices {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  margin-bottom: $space-3;
}

.lc-results__row,
.lc-invoices__row {
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-2 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: transparent;
  color: inherit;
  text-align: start;
  text-decoration: none;

  > :last-child {
    margin-inline-start: auto;
  }
}

.lc-results__row {
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: $stb-primary;
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
}

.lc-stack {
  display: flex;
  flex-direction: column;
  gap: $space-1;
}
</style>
