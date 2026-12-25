<!-- components/employees/OnboardingModal.vue -->
<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modelValue" class="ob-overlay">
        <div class="ob-panel">
          <!-- ══ Header ══════════════════════════════════════════════════════ -->
          <div class="ob-header">
            <div class="ob-header__title">
              <UserPlus :size="22" class="ob-header__icon" />
              <div>
                <h2>إضافة موظف جديد</h2>
                <p>أكمل الخطوات لإنشاء ملف الموظف الكامل</p>
              </div>
            </div>
            <button class="ob-close" @click="handleClose">
              <X :size="20" />
            </button>
          </div>

          <!-- ══ Tab Bar ═════════════════════════════════════════════════════ -->
          <div class="ob-tabs">
            <button
              v-for="tab in tabs"
              :key="tab.key"
              class="ob-tab"
              :class="{
                'ob-tab--active': activeTab === tab.key,
                'ob-tab--done': isTabDone(tab.key),
                'ob-tab--optional': tab.optional,
              }"
              @click="goTo(tab.key)"
            >
              <span class="ob-tab__icon">
                <component :is="tab.icon" :size="16" />
              </span>
              <span class="ob-tab__label">{{ tab.label }}</span>
              <span v-if="tab.optional" class="ob-tab__badge">اختياري</span>
              <CheckCircle2
                v-if="isTabDone(tab.key)"
                :size="14"
                class="ob-tab__check"
              />
            </button>
          </div>

          <!-- ══ Content ════════════════════════════════════════════════════ -->
          <div class="ob-body">
            <!-- ─ تاب 1: بيانات الموظف ──────────────────────────────────── -->
            <div v-show="activeTab === 'employee'" class="ob-section">
              <div class="section-title">
                <User :size="18" />
                <span>البيانات الأساسية للموظف</span>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label class="form-label required">الاسم الكامل</label>
                  <input
                    v-model="form.employee.fullName"
                    type="text"
                    class="form-input"
                    :class="{ 'form-input--error': errors.fullName }"
                    placeholder="محمد أحمد العمري"
                    @blur="validateSingleField('fullName')"
                  />
                  <span v-if="errors.fullName" class="form-error">{{
                    errors.fullName
                  }}</span>
                </div>

                <div class="form-group">
                  <label class="form-label required">الجنسية</label>
                  <select
                    v-model="form.employee.nationalityType"
                    class="form-select"
                    :class="{ 'form-select--error': errors.nationalityType }"
                    @change="validateSingleField('nationalityType')"
                  >
                    <option value="" disabled>اختر...</option>
                    <option
                      v-for="o in nationalityOptions"
                      :key="o.value"
                      :value="o.value"
                    >
                      {{ o.label }}
                    </option>
                  </select>
                  <span v-if="errors.nationalityType" class="form-error">{{
                    errors.nationalityType
                  }}</span>
                </div>

                <Transition name="slide-down">
                  <div
                    v-if="form.employee.nationalityType === 'non_saudi'"
                    class="form-group"
                  >
                    <label
                      class="form-label"
                      :class="{ required: residencyRequired }"
                      >تاريخ انتهاء {{ residencyLabel }}</label
                    >
                    <StbDateInput
                      v-model="form.employee.iqamaExpiryDate"
                      type="date"
                      class="form-input"
                      :class="{ 'form-input--error': errors.iqamaExpiryDate }"
                      @blur="validateSingleField('iqamaExpiryDate')"
                    />
                    <span v-if="errors.iqamaExpiryDate" class="form-error">{{
                      errors.iqamaExpiryDate
                    }}</span>
                  </div>
                </Transition>

                <div class="form-group">
                  <label class="form-label">{{ nationalIdLabel }}</label>
                  <input
                    v-model="form.employee.nationalId"
                    type="text"
                    class="form-input"
                    :class="{ 'form-input--error': errors.nationalId }"
                    :placeholder="nationalIdLabel"
                    maxlength="20"
                    @input="
                      form.employee.nationalId =
                        form.employee.nationalId.replace(/[^0-9]/g, '')
                    "
                    @blur="validateSingleField('nationalId')"
                  />
                  <small v-if="idHint" class="form-hint">{{ idHint }}</small>
                  <span v-if="errors.nationalId" class="form-error">{{
                    errors.nationalId
                  }}</span>
                </div>

                <!-- الرقم الشخصي في وزارة الموارد البشرية: لملف حماية الأجور الإماراتي -->
                <div v-if="isUae" class="form-group">
                  <label class="form-label">الرقم الشخصي في الوزارة</label>
                  <input
                    v-model="form.employee.laborPersonId"
                    type="text"
                    class="form-input"
                    dir="ltr"
                    inputmode="numeric"
                    maxlength="14"
                    placeholder="14 رقماً"
                    @input="
                      form.employee.laborPersonId =
                        form.employee.laborPersonId.replace(/[^0-9]/g, '')
                    "
                  />
                </div>

                <!-- ✅ حقل رفع صورة الهوية -->
                <div class="form-group form-group--full">
                  <label class="form-label">صورة/ملف الهوية</label>
                  <StbUploader
                    v-model="form.employee.nationalIdCard"
                    endpoint="/files/employee"
                    field-name="files"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    :max-size="5 * 1024 * 1024"
                    idle-title="ارفع صورة الهوية أو ملف PDF"
                    hint="JPG / PNG / WebP / PDF — بحد أقصى 5 MB"
                    @error="toast.error"
                  />
                </div>

                <div class="form-group">
                  <label class="form-label required">المسمى الوظيفي</label>
                  <input
                    v-model="form.employee.jobTitle"
                    type="text"
                    class="form-input"
                    :class="{ 'form-input--error': errors.jobTitle }"
                    placeholder="مهندس برمجيات أول"
                    @blur="validateSingleField('jobTitle')"
                  />
                  <span v-if="errors.jobTitle" class="form-error">{{
                    errors.jobTitle
                  }}</span>
                </div>

                <div class="form-group">
                  <label class="form-label">المدير المباشر</label>
                  <select
                    v-model="form.employee.managerId"
                    class="form-select"
                  >
                    <option value="">
                      {{ teamScoped ? "تحت إدارتي" : "بلا مدير مباشر" }}
                    </option>
                    <option
                      v-for="m in managerOptions"
                      :key="m.id"
                      :value="m.id"
                    >
                      {{ m.fullName }}{{ m.jobTitle ? ` — ${m.jobTitle}` : "" }}
                    </option>
                  </select>
                  <small class="field-hint"
                    >موقعه في الهيكل التنظيمي، وإليه تصل طلباته</small
                  >
                </div>

                <div class="form-group">
                  <label class="form-label">يقدّم طلبات بعد (يوم)</label>
                  <StbNumberInput
                    v-model="form.employee.requestEligibilityDays"
                    min="0"
                    max="365"
                    class="form-input"
                    :placeholder="`${hrSettings.policy?.requestEligibilityDays ?? 5} أيام (الافتراضي)`"
                    dir="ltr"
                  />
                  <small class="field-hint"
                    >إجازة، سلفة، قرض… لا تُقبل منه قبل مرورها على التحاقه</small
                  >
                </div>

                <div class="form-group form-group--full">
                  <label class="form-label">صورة الموظف</label>
                  <StbUploader
                    v-model="form.employee.photo"
                    endpoint="/files/employee"
                    field-name="files"
                    accept="image/jpeg,image/png,image/webp"
                    :max-size="5 * 1024 * 1024"
                    show-preview
                    idle-title="صورة تظهر في بطاقته بالهيكل"
                    hint="JPG / PNG / WebP — بحد أقصى 5 MB"
                    @error="toast.error"
                  />
                </div>

                <!-- ✅ حقل رقم الهاتف -->
                <div class="form-group">
                  <label class="form-label required">رقم الهاتف</label>
                  <StbPhoneInput
                    v-model="form.employee.phone"
                    :input-class="{ 'form-input--error': errors.phone }"
                    @blur="validateSingleField('phone')"
                  />
                  <span v-if="errors.phone" class="form-error">{{
                    errors.phone
                  }}</span>
                </div>

                <div class="form-group">
                  <label class="form-label">رقم البصمة على الجهاز</label>
                  <input
                    v-model="form.employee.attendancePin"
                    type="text"
                    class="form-input"
                    dir="ltr"
                    maxlength="20"
                    placeholder="اختياري"
                  />
                  <small class="form-hint">
                    إن كان مسجّلاً على جهاز البصمة من قبل برقم؛ فارغ = يُعرف
                    بكوده.
                  </small>
                </div>

                <div class="form-group">
                  <label class="form-label required">الحالة الوظيفية</label>
                  <select
                    v-model="form.employee.status"
                    class="form-select"
                    :class="{ 'form-select--error': errors.status }"
                    @change="validateSingleField('status')"
                  >
                    <option value="active">✅ نشط</option>
                    <option value="inactive">غير نشط</option>
                  </select>
                  <span v-if="errors.status" class="form-error">{{
                    errors.status
                  }}</span>
                </div>

                <div v-if="branchesStore.hasMany" class="form-group">
                  <label class="form-label">الفرع</label>
                  <select v-model="form.employee.branchId" class="form-select">
                    <option value="">الفرع الرئيسي</option>
                    <option
                      v-for="branch in branchesStore.activeOptions.filter(
                        (b) => !b.isMain,
                      )"
                      :key="branch.id"
                      :value="branch.id"
                    >
                      {{ branch.name }}
                    </option>
                  </select>
                </div>

                <!-- ✅ قسم اختيار/إنشاء القسم -->
                <div class="form-group form-group--full">
                  <label class="form-label required">القسم</label>
                  <div class="role-toggle">
                    <button
                      type="button"
                      class="role-toggle__btn"
                      :class="{
                        'role-toggle__btn--active':
                          form.departmentMode === 'existing',
                      }"
                      @click="form.departmentMode = 'existing'"
                    >
                      <ListChecks :size="15" />
                      اختر قسم موجود
                    </button>
                    <button
                      type="button"
                      class="role-toggle__btn"
                      :class="{
                        'role-toggle__btn--active':
                          form.departmentMode === 'new',
                      }"
                      @click="form.departmentMode = 'new'"
                    >
                      <Plus :size="15" />
                      إنشاء قسم جديد
                    </button>
                  </div>

                  <Transition name="slide-down">
                    <div v-if="form.departmentMode === 'existing'" class="mt-3">
                      <select
                        v-model="form.employee.departmentId"
                        class="form-select"
                        :class="{ 'form-select--error': errors.departmentId }"
                        @change="validateSingleField('departmentId')"
                      >
                        <option value="" disabled>اختر القسم...</option>
                        <option
                          v-for="dept in departmentsStore.departments"
                          :key="dept.id"
                          :value="dept.id"
                        >
                          {{ dept.name }}
                        </option>
                      </select>
                      <span v-if="errors.departmentId" class="form-error">{{
                        errors.departmentId
                      }}</span>
                      <small
                        v-if="!departmentsStore.departments.length"
                        class="form-hint"
                      >
                        لا توجد أقسام مسجلة بعد. اختر "إنشاء قسم جديد" بدلاً من
                        ذلك.
                      </small>
                    </div>
                  </Transition>

                  <Transition name="slide-down">
                    <div v-if="form.departmentMode === 'new'" class="mt-3">
                      <input
                        v-model="form.newDepartment.name"
                        type="text"
                        class="form-input"
                        :class="{ 'form-input--error': errors.departmentName }"
                        placeholder="مثال: تقنية المعلومات"
                        @blur="validateSingleField('departmentName')"
                      />
                      <span v-if="errors.departmentName" class="form-error">{{
                        errors.departmentName
                      }}</span>
                    </div>
                  </Transition>
                </div>
              </div>

              <!-- ✅ قسم اوقات الدوام -->
              <div class="shift-section mt-4">
                <div class="section-title">
                  <Clock :size="18" />
                  <span>وقت دوام العمل (الدوام)</span>
                </div>

                <div class="role-toggle">
                  <button
                    type="button"
                    class="role-toggle__btn"
                    :class="{
                      'role-toggle__btn--active': form.shiftMode === 'existing',
                    }"
                    @click="form.shiftMode = 'existing'"
                  >
                    <ListChecks :size="15" />
                    اختر وقت دوام موجود
                  </button>
                  <button
                    type="button"
                    class="role-toggle__btn"
                    :class="{
                      'role-toggle__btn--active': form.shiftMode === 'new',
                    }"
                    @click="form.shiftMode = 'new'"
                  >
                    <Plus :size="15" />
                    إنشاء وقت دوام جديد
                  </button>
                  <button
                    type="button"
                    class="role-toggle__btn"
                    :class="{
                      'role-toggle__btn--active': form.shiftMode === 'none',
                    }"
                    @click="form.shiftMode = 'none'"
                  >
                    <Ban :size="15" />
                    بدون وقت دوام
                  </button>
                </div>

                <!-- وقت دوام موجود -->
                <Transition name="slide-down">
                  <div v-if="form.shiftMode === 'existing'" class="mt-3">
                    <select
                      v-model="form.employee.shiftId"
                      class="form-select"
                      :class="{ 'form-select--error': errors.shiftId }"
                      @change="validateSingleField('shiftId')"
                    >
                      <option value="" disabled>اختر اوقات الدوام...</option>
                      <option
                        v-for="shift in shiftsStore.shifts"
                        :key="shift.id"
                        :value="shift.id"
                      >
                        {{ shift.name }} ({{ shift.startTime }} -
                        {{ shift.endTime }})
                      </option>
                    </select>
                    <span v-if="errors.shiftId" class="form-error">{{
                      errors.shiftId
                    }}</span>
                    <small v-if="!shiftsStore.shifts.length" class="form-hint">
                      لا توجد أوقات دوام مسجلة بعد. اختر "إنشاء وقت دوام جديد"
                      بدلاً من ذلك.
                    </small>
                  </div>
                </Transition>

                <!-- وقت دوام جديد -->
                <Transition name="slide-down">
                  <div v-if="form.shiftMode === 'new'" class="mt-3 form-grid">
                    <div class="form-group form-group--full">
                      <label class="form-label required"
                        >اسم اوقات الدوام</label
                      >
                      <input
                        v-model="form.newShift.name"
                        type="text"
                        class="form-input"
                        :class="{ 'form-input--error': errors.shiftName }"
                        placeholder="مثال: اوقات الدوام الصباحي"
                        @blur="validateSingleField('shiftName')"
                      />
                      <span v-if="errors.shiftName" class="form-error">{{
                        errors.shiftName
                      }}</span>
                    </div>
                    <div class="form-group">
                      <label class="form-label required"
                        >وقت بداية الدوام</label
                      >
                      <StbDateInput
                        v-model="form.newShift.startTime"
                        type="time"
                        class="form-input"
                        :class="{ 'form-input--error': errors.shiftStartTime }"
                        @blur="validateSingleField('shiftStartTime')"
                      />
                      <span v-if="errors.shiftStartTime" class="form-error">{{
                        errors.shiftStartTime
                      }}</span>
                    </div>
                    <div class="form-group">
                      <label class="form-label required"
                        >وقت نهاية الدوام</label
                      >
                      <StbDateInput
                        v-model="form.newShift.endTime"
                        type="time"
                        class="form-input"
                        :class="{ 'form-input--error': errors.shiftEndTime }"
                        @blur="validateSingleField('shiftEndTime')"
                      />
                      <span v-if="errors.shiftEndTime" class="form-error">{{
                        errors.shiftEndTime
                      }}</span>
                    </div>
                    <div class="form-group form-group--full">
                      <label class="form-label required"
                        >فترة السماحية (دقائق)</label
                      >
                      <StbNumberInput
                        v-model.number="form.newShift.gracePeriod"
                        min="0"
                        class="form-input"
                        placeholder="30"
                      />
                    </div>
                  </div>
                </Transition>

                <Transition name="slide-down">
                  <div v-if="form.shiftMode === 'none'" class="mt-3">
                    <div class="info-note">
                      <Info :size="15" />
                      <span
                        >سيتم إنشاء الموظف بدون وقت دوام محدد. يمكن تعيين وقت
                        دوام لاحقًا من صفحة الموظف.</span
                      >
                    </div>
                  </div>
                </Transition>
              </div>

              <!-- ✅ قسم المؤهلات التعليمية -->
              <div class="education-toggle-section mt-4">
                <div class="toggle-card">
                  <div class="toggle-card__info">
                    <GraduationCap :size="20" class="toggle-card__icon" />
                    <div>
                      <strong>المؤهلات العلمية</strong>
                      <p>إضافة وتعديل درجات الشهادات</p>
                    </div>
                  </div>
                  <label class="toggle-switch">
                    <input v-model="showEducationForm" type="checkbox" />
                    <span class="toggle-switch__track"></span>
                  </label>
                </div>

                <Transition name="slide-down">
                  <div v-if="showEducationForm" class="mt-4">
                    <div class="add-edu-header">
                      <button
                        type="button"
                        class="btn btn--sm btn--outline btn--dashed"
                        @click="addEducationRow"
                      >
                        <Plus :size="14" /> إضافة مؤهل جديد
                      </button>
                    </div>

                    <div
                      v-for="(edu, index) in form.educations"
                      :key="index"
                      class="education-item-card"
                    >
                      <div class="edu-item-header">
                        <span class="edu-index">#{{ index + 1 }}</span>
                        <button
                          type="button"
                          class="btn btn--icon btn--danger btn--sm"
                          @click="removeEducationRow(index)"
                          title="حذف"
                        >
                          <Trash2 :size="16" />
                        </button>
                      </div>

                      <div class="edu-item-fields">
                        <div class="form-group">
                          <label class="form-label required">نوع الشهادة</label>
                          <input
                            v-model="edu.degree"
                            type="text"
                            class="form-input"
                            :class="{
                              'form-input--error':
                                !edu.degree && showEducationErrors,
                            }"
                            placeholder="مثال: بكالوريوس هندسة"
                            @blur="validateEducationFields()"
                          />
                        </div>

                        <div class="form-group">
                          <label class="form-label">رقم الشهادة</label>
                          <input
                            v-model="edu.certificateNumber"
                            type="text"
                            class="form-input"
                            placeholder="رقم الوثيقة"
                          />
                        </div>

                        <div class="form-group">
                          <label class="form-label required"
                            >جهة الإصدار / المصدر</label
                          >
                          <input
                            v-model="edu.issuingAuthority"
                            type="text"
                            class="form-input"
                            :class="{
                              'form-input--error':
                                !edu.issuingAuthority && showEducationErrors,
                            }"
                            placeholder="مثال: جامعة الملك سعود"
                            @blur="validateEducationFields()"
                          />
                        </div>

                        <div class="form-group">
                          <label class="form-label"
                            >تاريخ الانتهاء (اختياري)</label
                          >
                          <StbDateInput
                            v-model="edu.expiryDate"
                            type="date"
                            class="form-input"
                          />
                        </div>

                        <div class="form-group form-group--full">
                          <label class="form-label">مرفق الشهادة</label>
                          <StbUploader
                            v-model="edu.attachment"
                            endpoint="/files/employee"
                            field-name="files"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            :max-size="5 * 1024 * 1024"
                            idle-title="ارفع صورة أو ملف PDF"
                            hint="JPG / PNG / WebP / PDF — بحد أقصى 5 MB"
                            @error="toast.error"
                          />
                        </div>
                      </div>
                    </div>

                    <div v-if="form.educations.length === 0" class="empty-mini">
                      <span
                        >لا توجد مؤهلات مضافة. اضغط "إضافة مؤهل جديد"
                        للبدء.</span
                      >
                    </div>
                  </div>
                </Transition>
              </div>
            </div>

            <!-- ─ تاب 2: حساب المستخدم ────────────────────────────────── -->
            <div v-show="activeTab === 'user'" class="ob-section">
              <div class="toggle-card">
                <div class="toggle-card__info">
                  <ShieldCheck :size="20" class="toggle-card__icon" />
                  <div>
                    <strong>ربط حساب مستخدم</strong>
                    <p>يتيح للموظف تسجيل الدخول والوصول للنظام</p>
                  </div>
                </div>
                <label class="toggle-switch">
                  <input
                    v-model="form.withUser"
                    type="checkbox"
                    @change="onToggleUser"
                  />
                  <span class="toggle-switch__track"></span>
                </label>
              </div>

              <Transition name="slide-down">
                <div v-if="form.withUser" class="user-form-wrapper">
                  <div class="form-grid">
                    <div class="form-group">
                      <label class="form-label required">اسم المستخدم</label>
                      <input
                        v-model="form.user.username"
                        type="text"
                        class="form-input"
                        :class="{ 'form-input--error': errors.username }"
                        placeholder="ahmed.ali"
                        dir="ltr"
                        @blur="validateSingleField('username')"
                      />
                      <span v-if="errors.username" class="form-error">{{
                        errors.username
                      }}</span>
                    </div>

                    <div class="form-group">
                      <label class="form-label required"
                        >البريد الإلكتروني</label
                      >
                      <input
                        v-model="form.user.email"
                        type="email"
                        class="form-input"
                        :class="{ 'form-input--error': errors.email }"
                        placeholder="ahmed@company.com"
                        dir="ltr"
                        @blur="validateSingleField('email')"
                      />
                      <span v-if="errors.email" class="form-error">{{
                        errors.email
                      }}</span>
                    </div>

                    <div class="form-group">
                      <label class="form-label required">كلمة المرور</label>
                      <div class="input-with-action">
                        <input
                          v-model="form.user.password"
                          :type="showPassword ? 'text' : 'password'"
                          class="form-input"
                          :class="{ 'form-input--error': errors.password }"
                          placeholder="••••••••"
                          dir="ltr"
                          @blur="validateSingleField('password')"
                        />
                        <button
                          type="button"
                          class="input-action-btn"
                          @click="showPassword = !showPassword"
                        >
                          <Eye v-if="!showPassword" :size="16" />
                          <EyeOff v-else :size="16" />
                        </button>
                        <button
                          type="button"
                          class="input-action-btn"
                          title="توليد كلمة مرور عشوائية"
                          @click="generatePassword"
                        >
                          <Wand2 :size="16" />
                        </button>
                      </div>
                      <span v-if="errors.password" class="form-error">{{
                        errors.password
                      }}</span>
                    </div>

                    <!-- ─ الدور ─ -->
                    <div class="form-group form-group--full">
                      <label class="form-label required">الدور الوظيفي</label>

                      <div class="role-toggle">
                        <button
                          type="button"
                          class="role-toggle__btn"
                          :class="{
                            'role-toggle__btn--active':
                              form.roleMode === 'existing',
                          }"
                          @click="form.roleMode = 'existing'"
                        >
                          <ListChecks :size="15" />
                          اختر دوراً موجوداً
                        </button>
                        <button
                          type="button"
                          class="role-toggle__btn"
                          :class="{
                            'role-toggle__btn--active': form.roleMode === 'new',
                          }"
                          @click="form.roleMode = 'new'"
                        >
                          <Plus :size="15" />
                          إنشاء دور جديد
                        </button>
                        <button
                          type="button"
                          class="role-toggle__btn"
                          :class="{
                            'role-toggle__btn--active':
                              form.roleMode === 'none',
                          }"
                          @click="form.roleMode = 'none'"
                        >
                          <Ban :size="15" />
                          بدون دور
                        </button>
                      </div>

                      <Transition name="slide-down">
                        <div v-if="form.roleMode === 'existing'" class="mt-3">
                          <select
                            v-model="form.user.roleId"
                            class="form-select"
                            :class="{ 'form-select--error': errors.roleId }"
                            @change="validateSingleField('roleId')"
                          >
                            <option value="" disabled>اختر الدور...</option>
                            <option
                              v-for="role in rolesStore.roles"
                              :key="role.id"
                              :value="role.id"
                            >
                              {{ role.name }}
                              <span v-if="role.permissions?.length">
                                ({{ role.permissions.length }} صلاحية)
                              </span>
                            </option>
                          </select>
                          <span v-if="errors.roleId" class="form-error">{{
                            errors.roleId
                          }}</span>

                          <div
                            v-if="selectedRolePermissions.length"
                            class="role-preview"
                          >
                            <span class="role-preview__title"
                              >صلاحيات الدور:</span
                            >
                            <div class="role-preview__tags">
                              <span
                                v-for="p in selectedRolePermissions.slice(0, 6)"
                                :key="p.id"
                                class="perm-tag"
                                :title="p.name"
                              >
                                {{ p.displayNameAr || p.name }}
                              </span>
                              <span
                                v-if="selectedRolePermissions.length > 6"
                                class="perm-tag perm-tag--more"
                              >
                                +{{ selectedRolePermissions.length - 6 }} أخرى
                              </span>
                            </div>
                          </div>
                        </div>
                      </Transition>

                      <Transition name="slide-down">
                        <div v-if="form.roleMode === 'new'" class="mt-3">
                          <div class="form-group">
                            <label class="form-label required"
                              >اسم الدور الجديد</label
                            >
                            <input
                              v-model="form.user.roleName"
                              type="text"
                              class="form-input"
                              :class="{
                                'form-input--error': errors.roleName,
                              }"
                              placeholder="مثال: مشرف المبيعات"
                              @blur="validateSingleField('roleName')"
                            />
                            <span v-if="errors.roleName" class="form-error">{{
                              errors.roleName
                            }}</span>
                          </div>

                          <div class="form-group">
                            <label class="form-label required"
                              >صلاحيات الدور
                              <span class="label-count"
                                >({{
                                  form.user.permissionIds?.length ?? 0
                                }}
                                محددة)</span
                              ></label
                            >

                            <div class="perm-search">
                              <Search :size="14" />
                              <input
                                v-model="permSearch"
                                type="text"
                                placeholder="بحث في الصلاحيات..."
                              />
                            </div>

                            <div class="perm-grid">
                              <label
                                v-for="perm in filteredPermissions"
                                :key="perm.id"
                                class="perm-checkbox"
                                :class="{
                                  'perm-checkbox--checked':
                                    form.user.permissionIds?.includes(perm.id),
                                }"
                              >
                                <input
                                  type="checkbox"
                                  :value="perm.id"
                                  v-model="form.user.permissionIds"
                                />
                                <div class="perm-label-content">
                                  <span class="perm-name-ar">{{
                                    perm.displayNameAr || perm.name
                                  }}</span>
                                  <small class="perm-tech-name">{{
                                    perm.name
                                  }}</small>
                                </div>
                              </label>
                            </div>
                          </div>
                        </div>
                      </Transition>

                      <Transition name="slide-down">
                        <div v-if="form.roleMode === 'none'" class="mt-3">
                          <div class="info-note">
                            <Info :size="15" />
                            <span
                              >سيتم إنشاء المستخدم بدون صلاحيات. يمكن تعيين دور
                              لاحقاً.</span
                            >
                          </div>
                        </div>
                      </Transition>
                    </div>
                  </div>
                </div>
              </Transition>

              <div v-if="!form.withUser" class="skip-note">
                <UserX :size="36" class="skip-note__icon" />
                <p>
                  سيتم إنشاء الموظف <strong>بدون حساب مستخدم</strong>. يمكنك
                  إضافة حساب لاحقاً.
                </p>
              </div>
            </div>

            <!-- ── تاب 3: العقد ─────────────────────────────────────────── -->
            <div v-show="activeTab === 'contract'" class="ob-section">
              <div class="toggle-card">
                <div class="toggle-card__info">
                  <FileText :size="20" class="toggle-card__icon" />
                  <div>
                    <strong>إنشاء عقد عمل</strong>
                    <p>تحديد نوع العقد ومدته وعدد أيام الإجازة</p>
                  </div>
                </div>
                <label class="toggle-switch">
                  <input v-model="form.withContract" type="checkbox" />
                  <span class="toggle-switch__track"></span>
                </label>
              </div>

              <Transition name="slide-down">
                <div v-if="form.withContract" class="form-grid mt-4">
                  <div class="form-group">
                    <label class="form-label required">نوع العقد</label>
                    <select
                      v-model="form.contract.contractType"
                      class="form-select"
                      :class="{ 'form-select--error': errors.contractType }"
                      @change="validateSingleField('contractType')"
                    >
                      <option value="" disabled>اختر النوع...</option>
                      <option value="دائم">دائم</option>
                      <option value="جزئي">جزئي (Part-Time)</option>
                      <option value="مرن">مرن (Flexible)</option>
                      <option value="عن بعد">عن بعد (Remote)</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                    <span v-if="errors.contractType" class="form-error">{{
                      errors.contractType
                    }}</span>
                  </div>

                  <div class="form-group">
                    <label class="form-label required"
                      >مدة العقد (بالشهور)</label
                    >
                    <StbNumberInput
                      v-model.number="form.contract.contractDurationMonths"
                      min="1"
                      class="form-input"
                      :class="{
                        'form-input--error': errors.contractDurationMonths,
                      }"
                      placeholder="مثال: 12"
                      @input="calculateContractDates"
                      @blur="validateSingleField('contractDurationMonths')"
                    />
                    <span
                      v-if="errors.contractDurationMonths"
                      class="form-error"
                      >{{ errors.contractDurationMonths }}</span
                    >
                  </div>

                  <div class="form-group">
                    <label class="form-label required">تاريخ بداية العقد</label>
                    <StbDateInput
                      v-model="form.contract.startDate"
                      type="date"
                      class="form-input"
                      :class="{ 'form-input--error': errors.startDate }"
                      @input="calculateContractDates"
                      @blur="validateSingleField('startDate')"
                    />
                    <span v-if="errors.startDate" class="form-error">{{
                      errors.startDate
                    }}</span>
                  </div>

                  <div class="form-group">
                    <label class="form-label"
                      >تاريخ نهاية العقد
                      <span class="label-optional"
                        >(محسوب تلقائياً)</span
                      ></label
                    >
                    <StbDateInput
                      v-model="form.contract.endDate"
                      type="date"
                      class="form-input"
                      readonly
                      style="
                        background-color: var(--stb-surface-2);
                        cursor: not-allowed;
                      "
                    />
                  </div>

                  <div class="form-group">
                    <label class="form-label required"
                      >أيام الإجازة السنوية</label
                    >
                    <div class="number-stepper">
                      <button
                        type="button"
                        @click="
                          form.contract.annualLeaveDays = Math.max(
                            0,
                            (form.contract.annualLeaveDays ?? suggestedLeave()) - 1,
                          )
                        "
                      >
                        <Minus :size="14" />
                      </button>
                      <StbNumberInput
                        v-model.number="form.contract.annualLeaveDays"
                        min="0"
                        max="365"
                        class="form-input"
                        :class="{ 'form-input--error': errors.annualLeaveDays }"
                        @blur="validateSingleField('annualLeaveDays')"
                      />
                      <button
                        type="button"
                        @click="
                          form.contract.annualLeaveDays =
                            (form.contract.annualLeaveDays ?? suggestedLeave()) + 1
                        "
                      >
                        <Plus :size="14" />
                      </button>
                    </div>
                    <span v-if="errors.annualLeaveDays" class="form-error">{{
                      errors.annualLeaveDays
                    }}</span>
                  </div>

                  <div class="form-group">
                    <label class="form-label required">التأمين الطبي</label>
                    <select
                      v-model="form.contract.medicalInsurance"
                      class="form-select"
                      :class="{ 'form-select--error': errors.medicalInsurance }"
                      @change="validateSingleField('medicalInsurance')"
                    >
                      <option value="بدون">بدون</option>
                      <option value="فردي">فردي</option>
                      <option value="عائلي">عائلي</option>
                    </select>
                    <span v-if="errors.medicalInsurance" class="form-error">{{
                      errors.medicalInsurance
                    }}</span>
                  </div>

                  <div
                    v-if="form.employee.nationalityType === 'non_saudi'"
                    class="form-group"
                  >
                    <label class="form-label required">الجنسية</label>
                    <select
                      v-model="form.contract.nationality"
                      class="form-select"
                      :class="{
                        'form-select--error': errors.contractNationality,
                      }"
                      required
                      @change="validateSingleField('contractNationality')"
                    >
                      <option value="" disabled>اختر الجنسية...</option>
                      <option
                        v-for="nat in NATIONALITIES"
                        :key="nat"
                        :value="nat"
                      >
                        {{ nat }}
                      </option>
                    </select>
                    <span
                      v-if="errors.contractNationality"
                      class="form-error"
                      >{{ errors.contractNationality }}</span
                    >
                  </div>

                  <div class="form-group">
                    <label class="form-label required">تذكرة طيران</label>
                    <select
                      v-model="form.contract.ticketType"
                      class="form-select"
                      :class="{ 'form-select--error': errors.ticketType }"
                      @change="validateSingleField('ticketType')"
                    >
                      <option value="بدون">بدون</option>
                      <option value="ذهاب فقط">ذهاب فقط</option>
                      <option value="ذهاب وعودة">ذهاب وعودة</option>
                    </select>
                    <span v-if="errors.ticketType" class="form-error">{{
                      errors.ticketType
                    }}</span>
                  </div>

                  <div class="form-group">
                    <label class="form-label required">فترة التجربة</label>
                    <select
                      v-model="form.contract.probationPeriod"
                      class="form-select"
                      :class="{ 'form-select--error': errors.probationPeriod }"
                      @change="calculateContractDates"
                      @blur="validateSingleField('probationPeriod')"
                    >
                      <option value="بدون">بدون</option>
                      <option value="3 شهور">3 شهور</option>
                      <option value="6 شهور">6 شهور</option>
                    </select>
                    <span v-if="errors.probationPeriod" class="form-error">{{
                      errors.probationPeriod
                    }}</span>
                  </div>

                  <div class="form-group" v-if="calculatedProbationEndDate">
                    <label class="form-label">تاريخ نهاية فترة التجربة</label>
                    <input
                      :value="formatDate(calculatedProbationEndDate)"
                      type="text"
                      class="form-input"
                      readonly
                      style="
                        background-color: var(--stb-surface-2);
                        cursor: not-allowed;
                        color: var(--stb-accent);
                      "
                    />
                  </div>

                  <div class="form-group form-group--full">
                    <label class="form-label">مرفق العقد</label>
                    <StbUploader
                      v-model="form.contract.attachments"
                      endpoint="/files/contract"
                      field-name="files"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      :max-size="5 * 1024 * 1024"
                      idle-title="ارفع صورة أو ملف PDF للعقد"
                      hint="JPG / PNG / WebP / PDF — بحد أقصى 5 MB للملف"
                      multiple
                      @error="toast.error"
                    />
                  </div>

                  <div class="form-group form-group--full">
                    <label class="form-label">ملاحظات العقد</label>
                    <textarea
                      v-model="form.contract.notes"
                      class="form-textarea"
                      placeholder="أي شروط أو ملاحظات خاصة بهذا العقد..."
                      rows="3"
                    ></textarea>
                  </div>
                </div>
              </Transition>

              <div v-if="!form.withContract" class="skip-note">
                <FileX :size="36" class="skip-note__icon" />
                <p>
                  سيتم إنشاء الموظف <strong>بدون عقد</strong>. يمكن إضافة عقد
                  لاحقاً.
                </p>
              </div>
            </div>

            <!-- ── تاب 4: الراتب ─────────────────────────────────────── -->
            <div v-show="activeTab === 'salary'" class="ob-section">
              <div class="toggle-card">
                <div class="toggle-card__info">
                  <Banknote :size="20" class="toggle-card__icon" />
                  <div>
                    <strong>تحديد الراتب</strong>
                    <p>الراتب الأساسي والبدلات</p>
                  </div>
                </div>
                <label class="toggle-switch">
                  <input v-model="form.withSalary" type="checkbox" />
                  <span class="toggle-switch__track"></span>
                </label>
              </div>

              <Transition name="slide-down">
                <div v-if="form.withSalary" class="mt-4">
                  <div class="form-grid">
                    <div class="form-group">
                      <label class="form-label required">الراتب الأساسي</label>
                      <div class="input-with-suffix">
                        <StbNumberInput
                          v-model.number="form.salary.basicSalary"
                          min="0"
                          class="form-input"
                          :class="{
                            'form-input--error': errors.basicSalary,
                          }"
                          placeholder="0"
                          dir="ltr"
                          @blur="validateSingleField('basicSalary')"
                        />
                        <span class="input-suffix">{{ currencyLabel() }}</span>
                      </div>
                      <span v-if="errors.basicSalary" class="form-error">{{
                        errors.basicSalary
                      }}</span>
                    </div>

                    <div class="form-group">
                      <label class="form-label required">بدل السكن</label>
                      <div class="input-with-suffix">
                        <StbNumberInput
                          v-model.number="form.salary.housingAllowance"
                          min="0"
                          class="form-input"
                          :class="{
                            'form-input--error': errors.housingAllowance,
                          }"
                          placeholder="0"
                          dir="ltr"
                          @blur="validateSingleField('housingAllowance')"
                        />
                        <span class="input-suffix">{{ currencyLabel() }}</span>
                      </div>
                      <span v-if="errors.housingAllowance" class="form-error">{{
                        errors.housingAllowance
                      }}</span>
                    </div>

                    <div class="form-group">
                      <label class="form-label required">بدل النقل</label>
                      <div class="input-with-suffix">
                        <StbNumberInput
                          v-model.number="form.salary.transportAllowance"
                          min="0"
                          class="form-input"
                          :class="{
                            'form-input--error': errors.transportAllowance,
                          }"
                          placeholder="0"
                          dir="ltr"
                          @blur="validateSingleField('transportAllowance')"
                        />
                        <span class="input-suffix">{{ currencyLabel() }}</span>
                      </div>
                      <span
                        v-if="errors.transportAllowance"
                        class="form-error"
                        >{{ errors.transportAllowance }}</span
                      >
                    </div>

                    <div class="form-group">
                      <label class="form-label required">بدلات أخرى</label>
                      <div class="input-with-suffix">
                        <StbNumberInput
                          v-model.number="form.salary.otherAllowances"
                          min="0"
                          class="form-input"
                          :class="{
                            'form-input--error': errors.otherAllowances,
                          }"
                          placeholder="0"
                          dir="ltr"
                          @blur="validateSingleField('otherAllowances')"
                        />
                        <span class="input-suffix">{{ currencyLabel() }}</span>
                      </div>
                      <span v-if="errors.otherAllowances" class="form-error">{{
                        errors.otherAllowances
                      }}</span>
                    </div>

                    <SalaryInsuranceFields
                      class="form-group--full"
                      v-model:enrolled="form.salary.insuranceEnrolled"
                      v-model:employee-rate="form.salary.insuranceEmployeeRate"
                      v-model:employer-rate="form.salary.insuranceEmployerRate"
                      v-model:cohort="form.salary.insuranceCohort"
                      v-model:wage="form.salary.insuranceWage"
                      :basic="Number(form.salary.basicSalary) || 0"
                      :housing="Number(form.salary.housingAllowance) || 0"
                      :total="salaryTotal"
                      :nationality="form.employee.nationalityType"
                    />

                    <SalaryTaxFields
                      class="form-group--full"
                      v-model:category="form.salary.taxCategory"
                      v-model:private-insurance="
                        form.salary.taxPrivateInsurance
                      "
                      v-model:opening="form.salary.taxOpening"
                      :pay="{
                        nationality: form.employee.nationalityType,
                        basic: Number(form.salary.basicSalary) || 0,
                        housing: Number(form.salary.housingAllowance) || 0,
                        total: salaryTotal,
                        enrolled: form.salary.insuranceEnrolled,
                        cohort: form.salary.insuranceCohort,
                        wage: form.salary.insuranceWage,
                        employeeRate: form.salary.insuranceEmployeeRate,
                        employerRate: form.salary.insuranceEmployerRate,
                      }"
                    />

                    <!-- ✅ طريقة الدفع -->
                    <div class="form-group form-group--full">
                      <label class="form-label required">طريقة الدفع</label>
                      <select
                        v-model="form.salary.paymentMethod"
                        class="form-select"
                        @change="onPaymentMethodChange"
                      >
                        <option value="CASH">نقدي (CASH)</option>
                        <option value="BANK">بنكي (BANK)</option>
                      </select>
                    </div>

                    <!-- ✅ الآيبان: يظهر فقط عند الدفع البنكي -->
                    <Transition name="slide-down">
                      <div
                        v-if="form.salary.paymentMethod === 'BANK'"
                        class="form-group form-group--full"
                      >
                        <label class="form-label required"
                          >{{ bankLabel }}</label
                        >
                        <input
                          v-model="form.salary.iban"
                          type="text"
                          class="form-input"
                          :class="{ 'form-input--error': errors.iban }"
                          :placeholder="bankHint"
                          dir="ltr"
                          maxlength="42"
                          autocomplete="off"
                          @input="onIbanInput"
                          @blur="validateSingleField('iban')"
                        />
                        <span v-if="errors.iban" class="form-error">{{
                          errors.iban
                        }}</span>
                      </div>
                    </Transition>
                    <div
                      v-if="form.salary.paymentMethod === 'BANK' && isUae"
                      class="form-group form-group--full"
                    >
                      <label class="form-label"
                        >رمز توجيه البنك (لملف حماية الأجور)</label
                      >
                      <input
                        v-model="form.salary.bankRoutingCode"
                        type="text"
                        class="form-input"
                        dir="ltr"
                        inputmode="numeric"
                        maxlength="9"
                        placeholder="9 أرقام"
                        autocomplete="off"
                        @input="
                          form.salary.bankRoutingCode =
                            form.salary.bankRoutingCode.replace(/[^0-9]/g, '')
                        "
                      />
                    </div>
                  </div>

                  <div class="salary-summary">
                    <div class="salary-summary__title">ملخص الراتب الشهري</div>
                    <div class="salary-summary__rows">
                      <div class="salary-row">
                        <span>الراتب الأساسي</span>
                        <span
                          >{{ fmt(form.salary.basicSalary) }}
                          {{ currencyLabel() }}</span
                        >
                      </div>
                      <div
                        v-if="form.salary.housingAllowance"
                        class="salary-row"
                      >
                        <span>بدل السكن</span>
                        <span
                          >+ {{ fmt(form.salary.housingAllowance) }}
                          {{ currencyLabel() }}</span
                        >
                      </div>
                      <div
                        v-if="form.salary.transportAllowance"
                        class="salary-row"
                      >
                        <span>بدل النقل</span>
                        <span
                          >+ {{ fmt(form.salary.transportAllowance) }}
                          {{ currencyLabel() }}</span
                        >
                      </div>
                      <div
                        v-if="form.salary.otherAllowances"
                        class="salary-row"
                      >
                        <span>بدلات أخرى</span>
                        <span
                          >+ {{ fmt(form.salary.otherAllowances) }}
                          {{ currencyLabel() }}</span
                        >
                      </div>
                      <div class="salary-row salary-row--total">
                        <span>الإجمالي</span>
                        <span
                          >{{ fmt(totalSalary) }} {{ currencyLabel() }}</span
                        >
                      </div>
                    </div>
                  </div>
                </div>
              </Transition>

              <div v-if="!form.withSalary" class="skip-note">
                <WalletCards :size="36" class="skip-note__icon" />
                <p>
                  سيتم إنشاء الموظف <strong>بدون راتب محدد</strong>. يمكن إضافة
                  الراتب لاحقاً.
                </p>
              </div>
            </div>

            <!-- ── تاب 5: مراجعة ─────────────────────────────────────── -->
            <div v-show="activeTab === 'review'" class="ob-section">
              <div class="review-grid">
                <div class="review-card">
                  <div class="review-card__header">
                    <User :size="16" />
                    <span>بيانات الموظف</span>
                    <button class="review-edit-btn" @click="goTo('employee')">
                      <Pencil :size="13" /> تعديل
                    </button>
                  </div>
                  <div class="review-rows">
                    <div class="review-row">
                      <span>الاسم</span>
                      <strong>{{ form.employee.fullName || "—" }}</strong>
                    </div>
                    <div class="review-row">
                      <span>الجنسية</span>
                      <strong>{{
                        nationalityLabel(form.employee.nationalityType)
                      }}</strong>
                    </div>
                    <div v-if="form.employee.jobTitle" class="review-row">
                      <span>المسمى</span>
                      <strong>{{ form.employee.jobTitle }}</strong>
                    </div>
                    <div class="review-row">
                      <span>القسم</span>
                      <strong>{{ selectedDepartmentLabel }}</strong>
                    </div>
                    <div v-if="branchesStore.hasMany" class="review-row">
                      <span>الفرع</span>
                      <strong>{{
                        branchesStore.nameOf(form.employee.branchId) ||
                        "الفرع الرئيسي"
                      }}</strong>
                    </div>
                    <div class="review-row">
                      <span>اوقات الدوام</span>
                      <strong>{{ selectedShiftLabel }}</strong>
                    </div>
                  </div>
                </div>

                <div class="review-card">
                  <div class="review-card__header">
                    <GraduationCap :size="16" />
                    <span>المؤهلات</span>
                    <button class="review-edit-btn" @click="goTo('employee')">
                      <Pencil :size="13" /> تعديل
                    </button>
                  </div>
                  <div v-if="form.educations.length > 0" class="review-rows">
                    <div
                      v-for="(edu, idx) in form.educations"
                      :key="idx"
                      class="review-row"
                    >
                      <div class="review-col">
                        <span>#{{ idx + 1 }} {{ edu.degree }}</span>
                        <small v-if="edu.issuingAuthority" class="text-muted">{{
                          edu.issuingAuthority
                        }}</small>
                      </div>
                      <strong v-if="edu.certificateNumber">{{
                        edu.certificateNumber
                      }}</strong>
                    </div>
                  </div>
                  <div v-else class="review-skip">
                    <span>لا توجد مؤهلات</span>
                  </div>
                </div>

                <div class="review-card">
                  <div class="review-card__header">
                    <ShieldCheck :size="16" />
                    <span>حساب المستخدم</span>
                    <button class="review-edit-btn" @click="goTo('user')">
                      <Pencil :size="13" /> تعديل
                    </button>
                  </div>
                  <div v-if="form.withUser" class="review-rows">
                    <div class="review-row">
                      <span>المستخدم</span>
                      <strong>{{ form.user.username }}</strong>
                    </div>
                    <div class="review-row">
                      <span>البريد</span>
                      <strong>{{ form.user.email }}</strong>
                    </div>
                  </div>
                  <div v-else class="review-skip">
                    <span>بدون حساب مستخدم</span>
                  </div>
                </div>

                <div class="review-card">
                  <div class="review-card__header">
                    <FileText :size="16" />
                    <span>عقد العمل</span>
                    <button class="review-edit-btn" @click="goTo('contract')">
                      <Pencil :size="13" /> تعديل
                    </button>
                  </div>
                  <div v-if="form.withContract" class="review-rows">
                    <div class="review-row">
                      <span>نوع العقد</span>
                      <strong>{{ form.contract.contractType }}</strong>
                    </div>
                    <div class="review-row">
                      <span>المدة</span>
                      <strong>{{
                        form.contract.contractDurationMonths
                          ? form.contract.contractDurationMonths + " شهر"
                          : "غير محدد"
                      }}</strong>
                    </div>
                    <div class="review-row">
                      <span>التأمين</span>
                      <strong>{{
                        form.contract.medicalInsurance || "بدون"
                      }}</strong>
                    </div>
                    <div
                      v-if="form.employee.nationalityType === 'non_saudi'"
                      class="review-row"
                    >
                      <span>الجنسية</span>
                      <strong>{{ form.contract.nationality || "—" }}</strong>
                    </div>
                    <div class="review-row">
                      <span>التذكرة</span>
                      <strong>{{ form.contract.ticketType || "بدون" }}</strong>
                    </div>
                    <div class="review-row">
                      <span>فترة التجربة</span>
                      <strong>{{
                        form.contract.probationPeriod || "بدون"
                      }}</strong>
                    </div>
                    <div v-if="calculatedProbationEndDate" class="review-row">
                      <span>نهاية التجربة</span>
                      <strong>{{ formatDate(calculatedProbationEndDate) }}</strong>
                    </div>
                  </div>
                  <div v-else class="review-skip">
                    <span>بدون عقد</span>
                  </div>
                </div>

                <div class="review-card">
                  <div class="review-card__header">
                    <Banknote :size="16" />
                    <span>الراتب</span>
                    <button class="review-edit-btn" @click="goTo('salary')">
                      <Pencil :size="13" /> تعديل
                    </button>
                  </div>
                  <div v-if="form.withSalary" class="review-rows">
                    <div class="review-row">
                      <span>الراتب الأساسي</span>
                      <strong
                        >{{ fmt(form.salary.basicSalary) }}
                        {{ currencyLabel() }}</strong
                      >
                    </div>
                    <div class="review-row">
                      <span>طريقة الدفع</span>
                      <strong>{{
                        form.salary.paymentMethod === "BANK" ? "بنكي" : "نقدي"
                      }}</strong>
                    </div>
                    <div
                      v-if="form.salary.paymentMethod === 'BANK'"
                      class="review-row"
                    >
                      <span>{{ bankLabel }}</span>
                      <strong dir="ltr">{{
                        bankText(form.salary.iban) || "—"
                      }}</strong>
                    </div>
                    <div class="review-row review-row--total">
                      <span>الإجمالي</span>
                      <strong
                        >{{ fmt(totalSalary) }} {{ currencyLabel() }}</strong
                      >
                    </div>
                  </div>
                  <div v-else class="review-skip">
                    <span>بدون راتب محدد</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- ══ Footer ══════════════════════════════════════════════════════ -->
          <div class="ob-footer">
            <button
              v-if="activeTab !== 'employee'"
              class="btn btn--ghost"
              @click="prevTab"
            >
              <ChevronRight :size="16" />
              السابق
            </button>
            <div v-else></div>

            <div class="ob-footer__steps">
              <span
                v-for="(tab, i) in tabs"
                :key="tab.key"
                class="step-dot"
                :class="{
                  'step-dot--active': activeTab === tab.key,
                  'step-dot--done': isTabDone(tab.key),
                }"
                @click="goTo(tab.key)"
              />
            </div>

            <button
              v-if="activeTab !== 'review'"
              class="btn btn--primary"
              @click="nextTab"
            >
              التالي
              <ChevronLeft :size="16" />
            </button>

            <button
              v-else
              class="btn btn--success"
              :disabled="submitting"
              @click="handleSubmit"
            >
              <span v-if="submitting" class="spinner spinner--sm" />
              <CheckCircle2 v-else :size="17" />
              {{ submitting ? "جاري الحفظ..." : "إنشاء الموظف" }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { useHrSettingsStore } from "@/stores/hrSettings";
import SalaryInsuranceFields from "@/components/employees/SalaryInsuranceFields.vue";
import SalaryTaxFields from "@/components/employees/SalaryTaxFields.vue";
import type { TaxCategory, TaxOpening } from "@/types/labor";
import { ref, reactive, computed, watch, onMounted } from "vue";
import {
  UserPlus,
  X,
  User,
  ShieldCheck,
  FileText,
  Banknote,
  ClipboardList,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Wand2,
  Search,
  Plus,
  Minus,
  Pencil,
  Info,
  Ban,
  ListChecks,
  UserX,
  FileX,
  WalletCards,
  GraduationCap,
  Trash2,
  Clock,
} from "lucide-vue-next";

import StbUploader from "@/components/global/StbUploader.vue";
import { useEmployeesStore } from "@/stores/employees";
import { useRolesStore } from "@/stores/roles";
import { usePermissionsStore } from "@/stores/permissions";
import { useShiftsStore } from "@/stores/shifts";
import { useDepartmentsStore } from "@/stores/departments";
import { useBranchesStore } from "@/stores/branches";
import { useToast } from "@/composables/useToast";
import { useAccess } from "@/composables/useAccess";
import { useAuthStore } from "@/stores/auth";
import type {
  Education,
  FileRef,
  NationalityType,
  OnboardingResult,
} from "@/types";
import { normalizeIban } from "@/utils/payment";

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{
  "update:modelValue": [boolean];
  created: [result: OnboardingResult];
}>();

// مسميات ونماذج دولة الشركة: الجنسية، الهوية، الإقامة، الحساب البنكي، والإجازة
const {
  law,
  nationalityLabel,
  nationalityOptions,
  nationalIdLabel,
  nationalIdHint,
  residencyLabel,
  residencyRequired,
  bankLabel,
  bankHint,
  bankError,
  bankText,
} = useLabor();
const residencyError = computed(
  () => `تاريخ انتهاء ${residencyLabel.value} مطلوب لغير المواطنين`,
);
const suggestedLeave = () => law.value?.annualLeave.suggested ?? 30;
const idHint = computed(() =>
  nationalIdHint(form.employee.nationalId, form.employee.nationalityType),
);
const salaryTotal = computed(
  () =>
    (Number(form.salary.basicSalary) || 0) +
    (Number(form.salary.housingAllowance) || 0) +
    (Number(form.salary.transportAllowance) || 0) +
    (Number(form.salary.otherAllowances) || 0),
);
// وصل قانون الدولة بعد فتح النموذج: يُقترح رصيدها إن لم يغيّره المستخدم
watch(law, (next, before) => {
  if (next && !before && form.contract.annualLeaveDays === 30) {
    form.contract.annualLeaveDays = next.annualLeave.suggested;
  }
});

const employeesStore = useEmployeesStore();
const rolesStore = useRolesStore();
const permissionsStore = usePermissionsStore();
const shiftsStore = useShiftsStore();
const departmentsStore = useDepartmentsStore();
const branchesStore = useBranchesStore();
const toast = useToast();
/** حقول حماية الأجور الإماراتية (الرقم الشخصي ورمز توجيه البنك) */
const auth = useAuthStore();
const isUae = computed(() => auth.country === "AE");

const NATIONALITIES = [
  "مصري",
  "يمني",
  "سوداني",
  "باكستاني",
  "هندي",
  "بنغلاديشي",
  "فلبيني",
  "إندونيسي",
  "نيبالي",
  "سريلانكي",
  "أردني",
  "سوري",
  "لبناني",
  "أخرى",
];

type TabKey = "employee" | "user" | "contract" | "salary" | "review";

/**
 * نطاق «فريقه فقط»: الموظف الجديد تحت إدارته (أو مدير من فريقه)، وحساب الدخول
 * ودوره قرار شركة — السيرفر يرفضه، فلا يظهر تبويبه.
 */
const { teamScoped } = useAccess();

const tabs = [
  { key: "employee" as TabKey, label: "الموظف", icon: User },
  {
    key: "user" as TabKey,
    label: "المستخدم",
    icon: ShieldCheck,
    optional: true,
  },
  { key: "contract" as TabKey, label: "العقد", icon: FileText, optional: true },
  { key: "salary" as TabKey, label: "الراتب", icon: Banknote, optional: true },
  { key: "review" as TabKey, label: "مراجعة", icon: ClipboardList },
].filter((tab) => !(teamScoped.value && tab.key === "user"));

const tabOrder: TabKey[] = tabs.map((t) => t.key);
const activeTab = ref<TabKey>("employee");
const doneTabs = ref<Set<TabKey>>(new Set());
const isTabDone = (key: TabKey) => doneTabs.value.has(key);

const goTo = (key: TabKey) => {
  activeTab.value = key;
};

const nextTab = () => {
  const idx = tabOrder.indexOf(activeTab.value);
  if (validateCurrentTab()) {
    doneTabs.value.add(activeTab.value);
    const nextKey = tabOrder[idx + 1];
    if (nextKey) activeTab.value = nextKey;
  } else {
    toast.error("يرجى تعبئة جميع الحقول المطلوبة قبل الانتقال");
  }
};

const prevTab = () => {
  const idx = tabOrder.indexOf(activeTab.value);
  if (idx > 0) {
    const prevKey = tabOrder[idx - 1];
    if (prevKey) activeTab.value = prevKey;
  }
};

// ── Form State ────────────────────────────────────────────────────────────────
const form = reactive({
  withUser: false,
  withContract: false,
  withSalary: false,
  roleMode: "none" as "existing" | "new" | "none",
  shiftMode: "none" as "existing" | "new" | "none",
  departmentMode: "existing" as "existing" | "new",

  employee: {
    fullName: "",
    nationalityType: "" as "saudi" | "non_saudi" | "outside_sponsorship" | "",
    iqamaExpiryDate: "",
    nationalId: "",
    nationalIdCard: null as FileRef | null,
    laborPersonId: "",
    phone: "",
    jobTitle: "",
    departmentId: "",
    branchId: "",
    status: "active" as "active" | "inactive" | "terminated",
    shiftId: "",
    attendancePin: "",
    managerId: "",
    photo: null as FileRef | null,
    requestEligibilityDays: "" as number | "",
  },

  user: {
    username: "",
    email: "",
    password: "",
    roleId: "",
    roleName: "",
    permissionIds: [] as string[],
  },

  newShift: {
    name: "",
    startTime: "",
    endTime: "",
    gracePeriod: 30,
  },

  newDepartment: {
    name: "",
  },

  contract: {
    contractType: "" as string,
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    annualLeaveDays: suggestedLeave(),
    contractDurationMonths: 12,
    ticketType: "بدون" as string,
    probationPeriod: "بدون" as string,
    medicalInsurance: "بدون" as string,
    nationality: "" as string,
    notes: "",
    attachments: [] as FileRef[],
  },

  salary: {
    basicSalary: 0,
    housingAllowance: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    paymentMethod: "CASH" as "CASH" | "BANK",
    iban: "",
    bankRoutingCode: "",
    insuranceEnrolled: true,
    insuranceEmployeeRate: null as number | null,
    insuranceEmployerRate: null as number | null,
    insuranceCohort: null as string | null,
    insuranceWage: null as number | null,
    taxCategory: "main" as TaxCategory,
    taxPrivateInsurance: null as number | null,
    taxOpening: null as TaxOpening | null,
  },

  educations: [] as Education[],
});

const hrSettings = useHrSettingsStore();
onMounted(() => {
  hrSettings.fetch().catch(() => undefined);
});
/** مرشحو المدير المباشر: موظفون نشطون */
const managerOptions = computed(() =>
  employeesStore.employees
    .filter((e) => e.status === "active")
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "ar")),
);

const showEducationForm = ref(false);
const showEducationErrors = ref(false);
const errors = reactive<Record<string, string>>({});
const submitting = ref(false);
const showPassword = ref(false);
const permSearch = ref("");

// ── Computed ──────────────────────────────────────────────────────────────────
const totalSalary = computed(
  () =>
    Number(form.salary.basicSalary || 0) +
    Number(form.salary.housingAllowance || 0) +
    Number(form.salary.transportAllowance || 0) +
    Number(form.salary.otherAllowances || 0),
);

const selectedRolePermissions = computed(() => {
  if (!form.user.roleId) return [];
  const role = rolesStore.roles.find((r) => r.id === form.user.roleId);
  return role?.permissions ?? [];
});

const filteredPermissions = computed(() => {
  const q = permSearch.value.toLowerCase();
  if (!q) return permissionsStore.permissions;
  return permissionsStore.permissions.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      (p.displayNameAr && p.displayNameAr.toLowerCase().includes(q)),
  );
});

const selectedDepartmentLabel = computed(() => {
  if (form.departmentMode === "existing") {
    const d = departmentsStore.departments.find(
      (dep) => dep.id === form.employee.departmentId,
    );
    return d ? d.name : "—";
  }
  return form.newDepartment.name || "—";
});

const selectedShiftLabel = computed(() => {
  if (form.shiftMode === "existing") {
    const s = shiftsStore.shifts.find((sh) => sh.id === form.employee.shiftId);
    return s ? `${s.name} (${s.startTime} - ${s.endTime})` : "—";
  }
  if (form.shiftMode === "new") {
    return form.newShift.name
      ? `${form.newShift.name} (${form.newShift.startTime || "--:--"} - ${
          form.newShift.endTime || "--:--"
        })`
      : "—";
  }
  return "بدون وقت دوام";
});

const calculatedProbationEndDate = computed(() => {
  if (!form.contract.startDate || form.contract.probationPeriod === "بدون")
    return "";
  const start = new Date(form.contract.startDate);
  let months = 0;
  if (form.contract.probationPeriod === "3 شهور") months = 3;
  else if (form.contract.probationPeriod === "6 شهور") months = 6;
  if (months === 0) return "";
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);
  return end.toISOString().split("T")[0];
});

// ── Watchers ──────────────────────────────────────────────────────────────────
watch(
  () => props.modelValue,
  (v) => {
    if (v) {
      if (!teamScoped.value) {
        rolesStore.fetchAll();
        permissionsStore.fetchAll();
      }
      shiftsStore.fetchAll();
      departmentsStore.fetchAll();
      branchesStore.fetchOptions();
      calculateContractDates();
    }
  },
);

// ── Toggle User Handler ───────────────────────────────────────────────────────
const onToggleUser = () => {
  if (!form.withUser) {
    form.roleMode = "none";
    form.user.roleId = "";
    form.user.roleName = "";
    form.user.permissionIds = [];
  }
};

// ── Validation Logic (FIXED) ──────────────────────────────────────────────────

/**
 * ✅ دالة جديدة: تتحقق من حقل واحد فقط دون مسح باقي الأخطاء
 * تستخدم عند الخروج من الحقل (blur/change)
 */
const validateSingleField = (field: string) => {
  // نتحقق فقط من الحقل المطلوب ونحدث خطأه فقط
  switch (field) {
    case "fullName":
      if (!form.employee.fullName.trim())
        errors.fullName = "الاسم الكامل مطلوب";
      else delete errors.fullName;
      break;
    case "nationalityType":
      if (!form.employee.nationalityType)
        errors.nationalityType = "نوع الجنسية مطلوب";
      else delete errors.nationalityType;

      // إذا تغيرت الجنسية لوافد، نتحقق من تاريخ الإقامة فوراً
      if (
        residencyRequired.value &&
        form.employee.nationalityType === "non_saudi" &&
        !form.employee.iqamaExpiryDate
      ) {
        errors.iqamaExpiryDate = residencyError.value;
      } else if (form.employee.nationalityType !== "non_saudi") {
        delete errors.iqamaExpiryDate;
      }
      break;
    case "iqamaExpiryDate":
      if (
        residencyRequired.value &&
        form.employee.nationalityType === "non_saudi" &&
        !form.employee.iqamaExpiryDate
      ) {
        errors.iqamaExpiryDate = residencyError.value;
      } else delete errors.iqamaExpiryDate;
      break;
    case "jobTitle":
      if (!form.employee.jobTitle.trim())
        errors.jobTitle = "المسمى الوظيفي مطلوب";
      else delete errors.jobTitle;
      break;
    case "phone":
      if (!form.employee.phone || !isValidPhone(form.employee.phone)) {
        errors.phone = "رقم الهاتف مطلوب ويجب أن يكون صالحاً للدولة المحددة";
      } else delete errors.phone;
      break;
    case "status":
      if (!form.employee.status) errors.status = "الحالة الوظيفية مطلوبة";
      else delete errors.status;
      break;
    case "departmentId":
      if (form.departmentMode === "existing" && !form.employee.departmentId) {
        errors.departmentId = "يرجى اختيار قسم";
      } else delete errors.departmentId;
      break;
    case "departmentName":
      if (form.departmentMode === "new" && !form.newDepartment.name.trim()) {
        errors.departmentName = "اسم القسم مطلوب";
      } else delete errors.departmentName;
      break;
    case "shiftId":
      if (form.shiftMode === "existing" && !form.employee.shiftId) {
        errors.shiftId = "يرجى اختيار وقت دوام";
      } else delete errors.shiftId;
      break;
    case "shiftName":
      if (form.shiftMode === "new" && !form.newShift.name.trim()) {
        errors.shiftName = "اسم اوقات الدوام مطلوب";
      } else delete errors.shiftName;
      break;
    case "shiftStartTime":
      if (form.shiftMode === "new" && !form.newShift.startTime) {
        errors.shiftStartTime = "وقت بداية الدوام مطلوب";
      } else delete errors.shiftStartTime;
      break;
    case "shiftEndTime":
      if (form.shiftMode === "new" && !form.newShift.endTime) {
        errors.shiftEndTime = "وقت نهاية الدوام مطلوب";
      } else delete errors.shiftEndTime;
      break;

    // User Fields
    case "username":
      if (!form.user.username.trim()) errors.username = "اسم المستخدم مطلوب";
      else delete errors.username;
      break;
    case "email":
      if (!form.user.email || !/\S+@\S+\.\S+/.test(form.user.email)) {
        errors.email = "بريد إلكتروني غير صالح";
      } else delete errors.email;
      break;
    case "password":
      if (!form.user.password || form.user.password.length < 8) {
        errors.password = "كلمة المرور يجب أن تكون 8 أحرف على الأقل";
      } else delete errors.password;
      break;
    case "roleId":
      if (form.roleMode === "existing" && !form.user.roleId) {
        errors.roleId = "يرجى اختيار دور";
      } else delete errors.roleId;
      break;
    case "roleName":
      if (form.roleMode === "new" && !form.user.roleName.trim()) {
        errors.roleName = "اسم الدور الجديد مطلوب";
      } else delete errors.roleName;
      break;

    // Contract Fields
    case "contractType":
      if (!form.contract.contractType)
        errors.contractType = "يرجى اختيار نوع العقد";
      else delete errors.contractType;
      break;
    case "startDate":
      if (!form.contract.startDate)
        errors.startDate = "تاريخ بداية العقد مطلوب";
      else delete errors.startDate;
      break;
    case "contractDurationMonths":
      if (
        !form.contract.contractDurationMonths ||
        form.contract.contractDurationMonths < 1
      ) {
        errors.contractDurationMonths =
          "مدة العقد مطلوبة ويجب أن تكون أكبر من 0";
      } else delete errors.contractDurationMonths;
      break;
    case "annualLeaveDays":
      if (
        form.contract.annualLeaveDays === undefined ||
        form.contract.annualLeaveDays < 0
      ) {
        errors.annualLeaveDays = "أيام الإجازة مطلوبة";
      } else delete errors.annualLeaveDays;
      break;
    case "medicalInsurance":
      if (!form.contract.medicalInsurance)
        errors.medicalInsurance = "يرجى تحديد حالة التأمين الطبي";
      else delete errors.medicalInsurance;
      break;
    case "ticketType":
      if (!form.contract.ticketType)
        errors.ticketType = "يرجى تحديد حالة التذكرة";
      else delete errors.ticketType;
      break;
    case "probationPeriod":
      if (!form.contract.probationPeriod)
        errors.probationPeriod = "يرجى تحديد فترة التجربة";
      else delete errors.probationPeriod;
      break;
    case "contractNationality":
      if (
        form.employee.nationalityType === "non_saudi" &&
        !form.contract.nationality
      ) {
        errors.contractNationality = "يرجى تحديد جنسية الموظف في العقد";
      } else delete errors.contractNationality;
      break;

    // Salary Fields
    case "basicSalary":
      if (!form.salary.basicSalary || form.salary.basicSalary <= 0) {
        errors.basicSalary = "الراتب الأساسي مطلوب ويجب أن يكون أكبر من صفر";
      } else delete errors.basicSalary;
      break;
    case "housingAllowance":
      if (
        form.salary.housingAllowance === undefined ||
        form.salary.housingAllowance < 0
      ) {
        errors.housingAllowance = "بدل السكن مطلوب";
      } else delete errors.housingAllowance;
      break;
    case "transportAllowance":
      if (
        form.salary.transportAllowance === undefined ||
        form.salary.transportAllowance < 0
      ) {
        errors.transportAllowance = "بدل النقل مطلوب";
      } else delete errors.transportAllowance;
      break;
    case "otherAllowances":
      if (
        form.salary.otherAllowances === undefined ||
        form.salary.otherAllowances < 0
      ) {
        errors.otherAllowances = "البدلات الأخرى مطلوبة";
      } else delete errors.otherAllowances;
      break;
    case "iban": {
      const msg = getIbanError();
      if (msg) errors.iban = msg;
      else delete errors.iban;
      break;
    }
  }
};

/**
 * ✅ دالة التحقق من المؤهلات بشكل منفصل
 */
const validateEducationFields = () => {
  if (showEducationForm.value && form.educations.length > 0) {
    const invalidEdu = form.educations.some(
      (e) => !e.degree || !e.issuingAuthority,
    );
    showEducationErrors.value = invalidEdu;
  } else {
    showEducationErrors.value = false;
  }
};

/**
 * ✅ دالة التحقق الشاملة: تمسح الأخطاء وتفحص كل شيء
 * تستخدم فقط عند الضغط على زر "التالي" أو "إنشاء الموظف"
 */
const clearErrors = () => {
  Object.keys(errors).forEach((k) => delete errors[k]);
};

const validateCurrentTab = (silent: boolean = false): boolean => {
  clearErrors();
  let isValid = true;

  if (activeTab.value === "employee") {
    if (!form.employee.fullName.trim()) {
      errors.fullName = "الاسم الكامل مطلوب";
      isValid = false;
    }
    if (!form.employee.nationalityType) {
      errors.nationalityType = "نوع الجنسية مطلوب";
      isValid = false;
    }
    if (
      residencyRequired.value &&
      form.employee.nationalityType === "non_saudi" &&
      !form.employee.iqamaExpiryDate
    ) {
      errors.iqamaExpiryDate = residencyError.value;
      isValid = false;
    }
    if (!form.employee.jobTitle.trim()) {
      errors.jobTitle = "المسمى الوظيفي مطلوب";
      isValid = false;
    }
    if (form.departmentMode === "existing" && !form.employee.departmentId) {
      errors.departmentId = "يرجى اختيار قسم";
      isValid = false;
    }
    if (form.departmentMode === "new" && !form.newDepartment.name.trim()) {
      errors.departmentName = "اسم القسم مطلوب";
      isValid = false;
    }
    if (!form.employee.phone || !isValidPhone(form.employee.phone)) {
      errors.phone = "رقم الهاتف مطلوب ويجب أن يكون صالحاً للدولة المحددة";
      isValid = false;
    }
    if (!form.employee.status) {
      errors.status = "الحالة الوظيفية مطلوبة";
      isValid = false;
    }
    if (form.shiftMode === "existing" && !form.employee.shiftId) {
      errors.shiftId = "يرجى اختيار وقت دوام";
      isValid = false;
    }
    if (form.shiftMode === "new") {
      if (!form.newShift.name.trim()) {
        errors.shiftName = "اسم اوقات الدوام مطلوب";
        isValid = false;
      }
      if (!form.newShift.startTime) {
        errors.shiftStartTime = "وقت بداية الدوام مطلوب";
        isValid = false;
      }
      if (!form.newShift.endTime) {
        errors.shiftEndTime = "وقت نهاية الدوام مطلوب";
        isValid = false;
      }
    }
    validateEducationFields();
    if (showEducationErrors.value) isValid = false;
  }

  if (activeTab.value === "user" && form.withUser) {
    if (!form.user.username.trim()) {
      errors.username = "اسم المستخدم مطلوب";
      isValid = false;
    }
    if (!form.user.email || !/\S+@\S+\.\S+/.test(form.user.email)) {
      errors.email = "بريد إلكتروني غير صالح";
      isValid = false;
    }
    if (!form.user.password || form.user.password.length < 8) {
      errors.password = "كلمة المرور يجب أن تكون 8 أحرف على الأقل";
      isValid = false;
    }
    if (form.roleMode === "existing" && !form.user.roleId) {
      errors.roleId = "يرجى اختيار دور";
      isValid = false;
    }
    if (form.roleMode === "new" && !form.user.roleName.trim()) {
      errors.roleName = "اسم الدور الجديد مطلوب";
      isValid = false;
    }
  }

  if (activeTab.value === "contract" && form.withContract) {
    if (!form.contract.contractType) {
      errors.contractType = "يرجى اختيار نوع العقد";
      isValid = false;
    }
    if (!form.contract.startDate) {
      errors.startDate = "تاريخ بداية العقد مطلوب";
      isValid = false;
    }
    if (
      !form.contract.contractDurationMonths ||
      form.contract.contractDurationMonths < 1
    ) {
      errors.contractDurationMonths = "مدة العقد مطلوبة";
      isValid = false;
    }
    if (
      form.contract.annualLeaveDays === undefined ||
      form.contract.annualLeaveDays < 0
    ) {
      errors.annualLeaveDays = "أيام الإجازة مطلوبة";
      isValid = false;
    }
    if (!form.contract.medicalInsurance) {
      errors.medicalInsurance = "يرجى تحديد التأمين الطبي";
      isValid = false;
    }
    if (!form.contract.ticketType) {
      errors.ticketType = "يرجى تحديد التذكرة";
      isValid = false;
    }
    if (!form.contract.probationPeriod) {
      errors.probationPeriod = "يرجى تحديد فترة التجربة";
      isValid = false;
    }
    if (
      form.employee.nationalityType === "non_saudi" &&
      !form.contract.nationality
    ) {
      errors.contractNationality = "يرجى تحديد الجنسية في العقد";
      isValid = false;
    }
  }

  if (activeTab.value === "salary" && form.withSalary) {
    if (!form.salary.basicSalary || form.salary.basicSalary <= 0) {
      errors.basicSalary = "الراتب الأساسي مطلوب";
      isValid = false;
    }
    if (
      form.salary.housingAllowance === undefined ||
      form.salary.housingAllowance < 0
    ) {
      errors.housingAllowance = "بدل السكن مطلوب";
      isValid = false;
    }
    if (
      form.salary.transportAllowance === undefined ||
      form.salary.transportAllowance < 0
    ) {
      errors.transportAllowance = "بدل النقل مطلوب";
      isValid = false;
    }
    if (
      form.salary.otherAllowances === undefined ||
      form.salary.otherAllowances < 0
    ) {
      errors.otherAllowances = "البدلات الأخرى مطلوبة";
      isValid = false;
    }
    const ibanError = getIbanError();
    if (ibanError) {
      errors.iban = ibanError;
      isValid = false;
    }
  }

  return isValid;
};

// ── Password Generator ────────────────────────────────────────────────────────
const generatePassword = () => {
  const chars = "ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!";
  form.user.password = Array.from(
    { length: 12 },
    () => chars[Math.floor(Math.random() * chars.length)],
  ).join("");
  showPassword.value = true;
};
// ── Payment Method / IBAN ─────────────────────────────────────────────────────
const getIbanError = (): string => {
  if (form.salary.paymentMethod !== "BANK") return "";
  return bankError(form.salary.iban);
};

const onIbanInput = () => {
  form.salary.iban = form.salary.iban.toUpperCase().replace(/[^A-Z0-9\s]/g, "");
  if (errors.iban) validateSingleField("iban");
};

const onPaymentMethodChange = () => {
  if (form.salary.paymentMethod !== "BANK") {
    form.salary.iban = "";
    delete errors.iban;
  }
};

// ── Education Handlers ───────────────────────────────────────────────────────
const addEducationRow = () => {
  form.educations.push({
    degree: "",
    certificateNumber: "",
    issuingAuthority: "",
    expiryDate: "",
    attachment: null,
  });
};

const removeEducationRow = (index: number) => {
  form.educations.splice(index, 1);
};

// ── Close Modal & Reset Form ────────────────────────────────────────────────
const handleClose = () => {
  emit("update:modelValue", false);
  setTimeout(() => {
    activeTab.value = "employee";
    doneTabs.value.clear();
    clearErrors();
    showEducationForm.value = false;
    showEducationErrors.value = false;
    Object.assign(form, {
      withUser: false,
      withContract: false,
      withSalary: false,
      roleMode: "none",
      shiftMode: "none",
      departmentMode: "existing",
      employee: {
        fullName: "",
        nationalityType: "" as NationalityType | "",
        iqamaExpiryDate: "",
        nationalId: "",
        nationalIdCard: null,
        laborPersonId: "",
        phone: "",
        jobTitle: "",
        departmentId: "",
        branchId: "",
        status: "active",
        shiftId: "",
        attendancePin: "",
        managerId: "",
        photo: null,
        requestEligibilityDays: "",
      },
      user: {
        username: "",
        email: "",
        password: "",
        roleId: "",
        roleName: "",
        permissionIds: [],
      },
      newShift: { name: "", startTime: "", endTime: "", gracePeriod: 30 },
      newDepartment: { name: "" },
      contract: {
        contractType: "",
        startDate: new Date().toISOString().split("T")[0],
        endDate: "",
        annualLeaveDays: suggestedLeave(),
        contractDurationMonths: 12,
        ticketType: "بدون",
        probationPeriod: "بدون",
        medicalInsurance: "بدون",
        nationality: "",
        notes: "",
        attachments: [],
      },
      salary: {
        basicSalary: 0,
        housingAllowance: 0,
        transportAllowance: 0,
        otherAllowances: 0,
        paymentMethod: "CASH",
        iban: "",
        bankRoutingCode: "",
        insuranceEnrolled: true,
        insuranceEmployeeRate: null,
        insuranceEmployerRate: null,
        insuranceCohort: null,
        insuranceWage: null,
        taxCategory: "main",
        taxPrivateInsurance: null,
        taxOpening: null,
      },
      educations: [],
    });
  }, 300);
};

// ── Submit Onboarding ───────────────────────────────────────────────────────
const handleSubmit = async () => {
  clearErrors();
  let allValid = true;

  // تحقق شامل قبل الإرسال
  if (
    !form.employee.fullName.trim() ||
    !form.employee.nationalityType ||
    !form.employee.jobTitle ||
    !form.employee.phone ||
    !form.employee.status
  )
    allValid = false;
  if (
    residencyRequired.value &&
    form.employee.nationalityType === "non_saudi" &&
    !form.employee.iqamaExpiryDate
  )
    allValid = false;
  if (form.departmentMode === "existing" && !form.employee.departmentId)
    allValid = false;
  if (form.departmentMode === "new" && !form.newDepartment.name.trim())
    allValid = false;
  if (showEducationForm.value && form.educations.length > 0) {
    if (form.educations.some((e) => !e.degree || !e.issuingAuthority))
      allValid = false;
  }
  if (form.shiftMode === "existing" && !form.employee.shiftId) allValid = false;
  if (
    form.shiftMode === "new" &&
    (!form.newShift.name.trim() ||
      !form.newShift.startTime ||
      !form.newShift.endTime)
  )
    allValid = false;
  if (form.withUser) {
    if (
      !form.user.username ||
      !form.user.email ||
      form.user.password.length < 8
    )
      allValid = false;
    if (form.roleMode === "existing" && !form.user.roleId) allValid = false;
    if (form.roleMode === "new" && !form.user.roleName) allValid = false;
  }
  if (form.withContract) {
    if (
      !form.contract.contractType ||
      !form.contract.startDate ||
      !form.contract.contractDurationMonths ||
      !form.contract.medicalInsurance ||
      !form.contract.ticketType ||
      !form.contract.probationPeriod
    )
      allValid = false;
    if (
      form.employee.nationalityType === "non_saudi" &&
      !form.contract.nationality
    )
      allValid = false;
  }
  if (form.withSalary) {
    if (!form.salary.basicSalary || form.salary.basicSalary <= 0)
      allValid = false;
    if (
      form.salary.housingAllowance === undefined ||
      form.salary.housingAllowance < 0
    )
      allValid = false;
    if (
      form.salary.transportAllowance === undefined ||
      form.salary.transportAllowance < 0
    )
      allValid = false;
    if (
      form.salary.otherAllowances === undefined ||
      form.salary.otherAllowances < 0
    )
      allValid = false;
    if (getIbanError()) allValid = false;
  }

  if (!allValid) {
    toast.error(
      "يرجى التأكد من تعبئة جميع الحقول المطلوبة في التبويبات المختلفة",
    );
    return;
  }

  submitting.value = true;
  try {
    const payload: Record<string, unknown> = {
      fullName: form.employee.fullName,
      nationalityType: form.employee.nationalityType,
      nationalId: form.employee.nationalId || undefined,
      nationalIdCardFileId: form.employee.nationalIdCard?.id,
      laborPersonId: form.employee.laborPersonId.trim() || undefined,
      phone: form.employee.phone || undefined,
      jobTitle: form.employee.jobTitle || undefined,
      attendancePin: form.employee.attendancePin.trim() || undefined,
      branchId: form.employee.branchId || undefined,
      managerId: form.employee.managerId || undefined,
      photoFileId: form.employee.photo?.id,
      requestEligibilityDays:
        form.employee.requestEligibilityDays === ""
          ? undefined
          : Number(form.employee.requestEligibilityDays),
      status: form.employee.status,
    };

    if (
      form.employee.nationalityType === "non_saudi" &&
      form.employee.iqamaExpiryDate
    ) {
      payload.iqamaExpiryDate = form.employee.iqamaExpiryDate;
    }

    if (form.educations.length > 0) {
      payload.educations = form.educations
        .filter((edu) => edu.degree)
        .map((edu) => ({
          degree: edu.degree,
          certificateNumber: edu.certificateNumber || undefined,
          issuingAuthority: edu.issuingAuthority || undefined,
          expiryDate: edu.expiryDate || undefined,
          attachmentFileId: edu.attachment?.id,
        }));
    }

    if (form.shiftMode === "existing" && form.employee.shiftId) {
      payload.shiftId = form.employee.shiftId;
    } else if (form.shiftMode === "new") {
      const createdShift = await shiftsStore.create({
        name: form.newShift.name,
        startTime: form.newShift.startTime,
        endTime: form.newShift.endTime,
        gracePeriod: form.newShift.gracePeriod,
      });
      payload.shiftId = createdShift.id;
    }

    if (form.departmentMode === "existing" && form.employee.departmentId) {
      payload.departmentId = form.employee.departmentId;
    } else if (
      form.departmentMode === "new" &&
      form.newDepartment.name.trim()
    ) {
      const createdDepartment = await departmentsStore.create({
        name: form.newDepartment.name.trim(),
      });
      payload.departmentId = createdDepartment.id;
    }

    if (form.withUser) {
      const user: Record<string, unknown> = {
        username: form.user.username,
        email: form.user.email,
        password: form.user.password,
      };
      if (form.roleMode === "existing" && form.user.roleId) {
        user.roleId = form.user.roleId;
      } else if (form.roleMode === "new" && form.user.roleName) {
        user.roleName = form.user.roleName;
        if (form.user.permissionIds.length)
          user.permissionIds = form.user.permissionIds;
      }
      payload.user = user;
    }

    if (form.withContract && form.contract.contractType) {
      payload.contract = {
        contractType: form.contract.contractType,
        startDate: form.contract.startDate,
        endDate: form.contract.endDate || undefined,
        annualLeaveDays: form.contract.annualLeaveDays,
        contractDurationMonths: form.contract.contractDurationMonths,
        ticketType: form.contract.ticketType,
        probationPeriod: form.contract.probationPeriod,
        medicalInsurance: form.contract.medicalInsurance,
        nationality: form.contract.nationality || undefined,
        notes: form.contract.notes || undefined,
        attachmentFileIds: form.contract.attachments.map((file) => file.id),
      };
    }

    if (form.withSalary && form.salary.basicSalary > 0) {
      payload.salary = {
        basicSalary: form.salary.basicSalary,
        housingAllowance: form.salary.housingAllowance || 0,
        transportAllowance: form.salary.transportAllowance || 0,
        otherAllowances: form.salary.otherAllowances || 0,
        insuranceEnrolled: form.salary.insuranceEnrolled,
        insuranceEmployeeRate: form.salary.insuranceEmployeeRate,
        insuranceEmployerRate: form.salary.insuranceEmployerRate,
        insuranceCohort: form.salary.insuranceCohort,
        insuranceWage: form.salary.insuranceWage,
        taxCategory: form.salary.taxCategory,
        taxPrivateInsurance: form.salary.taxPrivateInsurance,
        taxOpening: form.salary.taxOpening,
        paymentMethod: form.salary.paymentMethod,
        ...(form.salary.paymentMethod === "BANK" && {
          iban: normalizeIban(form.salary.iban),
          bankRoutingCode: form.salary.bankRoutingCode.trim() || undefined,
        }),
      };
    }

    const { useApi } = await import("@/composables/useApi");
    const api = useApi();
    const res = await api.post<OnboardingResult>("/employees/onboard", payload);

    employeesStore.employees.unshift(res.data.employee);
    toast.success(`تم إنشاء ملف الموظف "${form.employee.fullName}" بنجاح ✅`);
    emit("created", res.data);
    handleClose();
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في إنشاء الموظف"));
  } finally {
    submitting.value = false;
  }
};

// ─ Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: number) => formatNumber(Math.round(n || 0));
const calculateContractDates = () => {
  if (!form.contract.startDate) return;
  const startDate = new Date(form.contract.startDate);
  if (
    form.contract.contractDurationMonths &&
    form.contract.contractDurationMonths > 0
  ) {
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + form.contract.contractDurationMonths);
    form.contract.endDate = endDate.toISOString().split("T")[0] || "";
  } else {
    form.contract.endDate = "";
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.ob-overlay {
  position: fixed;
  inset: 0;
  background: $stb-scrim;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $space-4;
}
.ob-panel {
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  width: 100%;
  max-width: 780px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: $shadow-lg;
}
.ob-header {
  @include flex(row, center, space-between);
  padding: $space-4 $space-5;
  border-bottom: 1px solid $stb-border;
  background: $stb-surface-2;
  &__title {
    @include flex(row, center, flex-start, $space-4);
    h2 {
      font-size: $font-size-lg;
      font-weight: 600;
      margin: 0;
    }
    p {
      font-size: $font-size-xs;
      color: $stb-text-muted;
      margin: 0;
    }
  }
  &__icon {
    color: $stb-accent;
    flex-shrink: 0;
  }
}
.ob-close {
  @include flex(row, center, center);
  width: 36px;
  height: 36px;
  border-radius: $radius-md;
  border: none;
  background: transparent;
  color: $stb-text-muted;
  cursor: pointer;
  transition: all $transition-fast;
  &:hover {
    background: $stb-surface-3;
    color: $stb-text-primary;
  }
}
.ob-tabs {
  display: flex;
  // لا تنكمش حين يطول المحتوى: كانت الخطوات تُقصّ من أسفلها
  flex-shrink: 0;
  padding: 0 $space-5;
  border-bottom: 1px solid $stb-border;
  background: $stb-surface-2;
  gap: 2px;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}
.ob-tab {
  @include flex(row, center, center, $space-2);
  padding: $space-4 $space-4;
  border: none;
  background: transparent;
  color: $stb-text-muted;
  font-size: $font-size-sm;
  font-weight: 500;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  white-space: nowrap;
  transition: all $transition-fast;
  position: relative;
  &:hover:not(.ob-tab--active) {
    color: $stb-text-secondary;
    background: rgba($stb-accent, 0.04);
  }
  &--active {
    color: $stb-accent;
    border-bottom-color: $stb-accent;
    background: rgba($stb-accent, 0.06);
  }
  &--done:not(.ob-tab--active) {
    color: $stb-success;
  }
  &__icon {
    @include flex(row, center, center);
    opacity: 0.7;
  }
  &__badge {
    font-size: 10px;
    padding: 1px 5px;
    border-radius: $radius-sm;
    background: rgba($stb-accent, 0.15);
    color: $stb-accent;
    font-weight: 600;
  }
  &__check {
    color: $stb-success;
    flex-shrink: 0;
  }
}
.ob-body {
  flex: 1;
  overflow-y: auto;
  padding: $space-5;
}
.ob-section {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.section-title {
  @include flex(row, center, flex-start, $space-2);
  font-size: $font-size-sm;
  font-weight: 600;
  color: $stb-text-secondary;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding-bottom: $space-4;
  border-bottom: 1px solid $stb-border;
  margin-bottom: $space-2;
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  &--full {
    grid-column: span 2;
    @include respond-to("md") {
      grid-column: span 1;
    }
  }
}
.form-label {
  font-size: $font-size-sm;
  font-weight: 600;
  color: $stb-text-secondary;
  &.required::after {
    content: " *";
    color: $stb-danger;
  }
}
.label-optional {
  font-size: $font-size-xs;
  color: $stb-text-muted;
  font-weight: 400;
}
.label-count {
  font-size: $font-size-xs;
  color: $stb-accent;
  font-weight: 400;
}
.form-error {
  font-size: $font-size-xs;
  color: $stb-danger;
}
.form-input--error,
.form-select--error {
  border-color: $stb-danger !important;
}
.toggle-card {
  @include flex(row, center, space-between);
  padding: $space-4;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  &__info {
    @include flex(row, center, flex-start, $space-3);
    strong {
      display: block;
      font-size: $font-size-sm;
      font-weight: 600;
    }
    p {
      font-size: $font-size-xs;
      color: $stb-text-muted;
      margin: 0;
    }
  }
  &__icon {
    color: $stb-accent;
    flex-shrink: 0;
  }
}
.toggle-switch {
  position: relative;
  display: inline-block;
  width: 44px;
  height: 24px;
  cursor: pointer;
  input {
    opacity: 0;
    width: 0;
    height: 0;
    position: absolute;
  }
  &__track {
    position: absolute;
    inset: 0;
    background: $stb-surface-3;
    border-radius: 24px;
    border: 1px solid $stb-border;
    transition: all $transition-base;
    &::before {
      content: "";
      position: absolute;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: $stb-text-muted;
      top: 2px;
      right: 2px;
      transition: all $transition-base;
    }
  }
  input:checked + .toggle-switch__track {
    background: $stb-accent;
    border-color: $stb-accent;
    &::before {
      background: $stb-on-accent;
      right: calc(100% - 20px);
    }
  }
}
.role-toggle {
  @include flex(row, center, flex-start, $space-2);
  flex-wrap: wrap;
  &__btn {
    @include flex(row, center, center, $space-1);
    padding: $space-2 $space-3;
    border-radius: $radius-md;
    border: 1px solid $stb-border;
    background: transparent;
    color: $stb-text-muted;
    font-size: $font-size-xs;
    font-weight: 600;
    cursor: pointer;
    transition: all $transition-fast;
    &:hover {
      border-color: $stb-accent;
      color: $stb-accent;
    }
    &--active {
      background: rgba($stb-accent, 0.12);
      border-color: $stb-accent;
      color: $stb-accent;
    }
  }
}
.shift-section {
  padding-top: $space-2;
}
.role-preview {
  margin-top: $space-3;
  padding: $space-3;
  background: rgba($stb-accent, 0.05);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  &__title {
    font-size: $font-size-xs;
    color: $stb-text-muted;
    margin-bottom: $space-2;
    font-weight: 600;
  }
  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
  }
}
.perm-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: $radius-sm;
  background: rgba($stb-accent, 0.1);
  color: $stb-accent;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 120px;
  &--more {
    background: rgba($stb-text-muted, 0.1);
    color: $stb-text-muted;
  }
}
.perm-search {
  @include flex(row, center, flex-start, $space-2);
  padding: $space-2 $space-3;
  background: $stb-surface-3;
  border: 1px solid $stb-line-strong;
  border-radius: $radius-md;
  margin-bottom: $space-3;
  color: $stb-text-muted;
  input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    color: $stb-text-primary;
    font-size: $font-size-sm;
  }
}
.perm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: $space-2;
  max-height: 220px;
  overflow-y: auto;
  padding: $space-1;
}
.perm-checkbox {
  @include flex(row, center, flex-start, $space-2);
  padding: $space-2 $space-3;
  border-radius: $radius-md;
  border: 1px solid $stb-border;
  font-size: $font-size-xs;
  font-weight: 500;
  cursor: pointer;
  transition: all $transition-fast;
  color: $stb-text-secondary;
  align-items: flex-start;
  input {
    accent-color: $stb-accent;
    flex-shrink: 0;
    margin-top: 3px;
  }
  &--checked {
    background: rgba($stb-accent, 0.08);
    border-color: rgba($stb-accent, 0.4);
    color: $stb-accent;
  }
  &:hover:not(.perm-checkbox--checked) {
    border-color: $stb-accent;
  }
}
.perm-label-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
  line-height: 1.2;
}
.perm-name-ar {
  font-weight: 600;
  color: $stb-text-primary;
  font-size: $font-size-xs;
}
.perm-tech-name {
  font-family: monospace;
  font-size: 10px;
  color: $stb-text-muted;
  opacity: 0.8;
  direction: ltr;
  text-align: right;
}
.number-stepper {
  @include flex(row, stretch, flex-start);
  gap: 0;
  input {
    text-align: center;
    border-radius: 0;
    flex: 1;
    min-width: 0;
  }
  button {
    @include flex(row, center, center);
    width: 38px;
    flex-shrink: 0;
    border: 1px solid $stb-border;
    background: $stb-surface-2;
    color: $stb-text-secondary;
    cursor: pointer;
    transition: all $transition-fast;
    &:first-child {
      border-radius: 0 $radius-md $radius-md 0;
    }
    &:last-child {
      border-radius: $radius-md 0 0 $radius-md;
    }
    &:hover {
      background: $stb-accent;
      color: $stb-on-accent;
      border-color: $stb-accent;
    }
  }
}
.input-with-suffix {
  position: relative;
  input {
    padding-left: 44px;
  }
}
.input-suffix {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: $font-size-xs;
  font-weight: 600;
  color: $stb-text-muted;
  pointer-events: none;
}
.input-with-action {
  display: flex;
  gap: $space-2;
  input {
    flex: 1;
    min-width: 0;
  }
}
.input-action-btn {
  @include flex(row, center, center);
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border: 1px solid $stb-line-strong;
  border-radius: $radius-md;
  background: $stb-surface-2;
  color: $stb-text-muted;
  cursor: pointer;
  transition: all $transition-fast;
  &:hover {
    border-color: $stb-accent;
    color: $stb-accent;
    background: rgba($stb-accent, 0.08);
  }
}
.salary-summary {
  margin-top: $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  overflow: hidden;
  &__title {
    padding: $space-3 $space-4;
    background: $stb-surface-2;
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
    border-bottom: 1px solid $stb-border;
  }
  &__rows {
    padding: $space-2 0;
  }
}
.salary-row {
  @include flex(row, center, space-between);
  padding: $space-2 $space-4;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  &--total {
    border-top: 1px solid $stb-border;
    margin-top: $space-2;
    padding-top: $space-3;
    font-weight: 600;
    color: $stb-text-primary;
    font-size: $font-size-base;
    strong {
      color: $stb-accent;
    }
  }
}
.skip-note {
  @include flex(column, center, center, $space-3);
  padding: $space-8 $space-4;
  text-align: center;
  color: $stb-text-muted;
  &__icon {
    opacity: 0.3;
  }
  p {
    font-size: $font-size-sm;
    max-width: 300px;
    line-height: 1.6;
    strong {
      color: $stb-text-secondary;
    }
  }
}
.info-note {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3;
  background: rgba($stb-accent, 0.06);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  svg {
    flex-shrink: 0;
    color: $stb-accent;
    margin-top: 1px;
  }
}
.review-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.review-card {
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  overflow: hidden;
  &__header {
    @include flex(row, center, flex-start, $space-2);
    padding: $space-3 $space-4;
    background: $stb-surface-2;
    border-bottom: 1px solid $stb-border;
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
    svg {
      color: $stb-accent;
    }
    span {
      flex: 1;
    }
  }
}
.review-edit-btn {
  @include flex(row, center, center, $space-1);
  padding: 2px $space-2;
  border-radius: $radius-sm;
  border: 1px solid $stb-border;
  background: transparent;
  color: $stb-text-muted;
  font-size: $font-size-xs;
  cursor: pointer;
  transition: all $transition-fast;
  &:hover {
    border-color: $stb-accent;
    color: $stb-accent;
  }
}
.review-rows {
  padding: $space-3 0;
}
.review-row {
  @include flex(row, center, space-between);
  padding: $space-2 $space-4;
  font-size: $font-size-sm;
  .review-col {
    display: flex;
    flex-direction: column;
  }
  span {
    color: $stb-text-muted;
  }
  strong {
    color: $stb-text-primary;
    font-weight: 600;
  }
  &--total strong {
    color: $stb-accent;
  }
}
.text-muted {
  font-size: 10px;
  color: $stb-text-muted;
}
.review-skip {
  padding: $space-4;
  text-align: center;
  font-size: $font-size-sm;
  color: $stb-text-muted;
}
.ob-footer {
  @include flex(row, center, space-between);
  padding: $space-4 $space-5;
  border-top: 1px solid $stb-border;
  background: $stb-surface-2;
}
.ob-footer__steps {
  @include flex(row, center, center, $space-2);
}
.step-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: $stb-border;
  cursor: pointer;
  transition: all $transition-fast;
  &--active {
    background: $stb-accent;
    width: 20px;
    border-radius: 4px;
  }
  &--done {
    background: $stb-success;
  }
}
.mt-3 {
  margin-top: $space-3;
}
.mt-4 {
  margin-top: $space-4;
}
.user-form-wrapper {
  padding-top: $space-4;
  border-top: 1px solid $stb-border;
  margin-top: $space-4;
}
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
  .ob-panel {
    transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
  .ob-panel {
    transform: scale(0.95) translateY(16px);
  }
}
.slide-down-enter-active,
.slide-down-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.slide-down-enter-from,
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
.form-textarea {
  width: 100%;
  background: $stb-surface-3;
  border: 1px solid $stb-line-strong;
  border-radius: $radius-md;
  padding: $space-3;
  color: $stb-text-primary;
  font-size: $font-size-sm;
  resize: vertical;
  font-family: inherit;
  transition: border-color $transition-fast;
  &:focus {
    outline: none;
    border-color: $stb-focus-ring;
  }
}
.education-toggle-section {
  .toggle-card {
    @include flex(row, center, space-between);
    padding: $space-4;
    background: $stb-surface-2;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;
    &__info {
      @include flex(row, center, flex-start, $space-3);
      strong {
        display: block;
        font-size: $font-size-sm;
        font-weight: 600;
      }
      p {
        font-size: $font-size-xs;
        color: $stb-text-muted;
        margin: 0;
      }
    }
    &__icon {
      color: $stb-accent;
      flex-shrink: 0;
    }
  }
  .toggle-switch {
    position: relative;
    display: inline-block;
    width: 44px;
    height: 24px;
    cursor: pointer;
    input {
      opacity: 0;
      width: 0;
      height: 0;
      position: absolute;
    }
    &__track {
      position: absolute;
      inset: 0;
      background: $stb-surface-3;
      border-radius: 24px;
      border: 1px solid $stb-border;
      transition: all $transition-base;
      &::before {
        content: "";
        position: absolute;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: $stb-text-muted;
        top: 2px;
        right: 2px;
        transition: all $transition-base;
      }
    }
    input:checked + .toggle-switch__track {
      background: $stb-accent;
      border-color: $stb-accent;
      &::before {
        background: $stb-on-accent;
        right: calc(100% - 20px);
      }
    }
  }
}
.add-edu-header {
  margin-bottom: $space-3;
  display: flex;
  justify-content: flex-end;
}
.education-item-card {
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  padding: $space-4;
  margin-bottom: $space-3;
  position: relative;
  .edu-item-header {
    @include flex(row, center, space-between);
    margin-bottom: $space-3;
    padding-bottom: $space-2;
    border-bottom: 1px solid $stb-border;
    .edu-index {
      font-size: $font-size-sm;
      font-weight: 600;
      color: $stb-accent;
    }
  }
  .edu-item-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: $space-3;
    @include respond-to("md") {
      grid-template-columns: 1fr;
    }
  }
}
.empty-mini {
  text-align: center;
  padding: $space-4;
  color: $stb-text-muted;
  font-size: $font-size-sm;
  background: rgba($stb-surface-3, 0.5);
  border-radius: $radius-md;
  border: 1px dashed $stb-border;
}

// ─── فون: النافذة بملء الشاشة والتبويبات تتمرر أفقياً ─────────────────────
@include respond-to("sm") {
  .ob-overlay {
    padding: 0;
    align-items: stretch;
  }
  .ob-panel {
    width: 100%;
    max-width: 100%;
    height: 100vh;
    height: 100dvh;
    max-height: none;
    border-radius: 0;
    border: none;
  }
  .ob-header {
    padding: $space-4;
  }
  .ob-tabs {
    padding: 0 $space-2;
  }
  .ob-tab {
    flex-shrink: 0;
    padding: $space-3;
  }
  .ob-body {
    padding: $space-4;
  }
  .ob-footer {
    padding: $space-3 $space-4
      calc(#{$space-3} + env(safe-area-inset-bottom, 0px));
  }
}

.field-hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
</style>
