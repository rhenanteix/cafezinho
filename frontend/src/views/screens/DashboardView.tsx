"use client";

import { useSearchParams } from "next/navigation";
import { Check, Copy, ExternalLink, Eye, HandCoins, LoaderCircle, LogOut, MailWarning, MousePointerClick, PartyPopper, Save } from "lucide-react";
import { LIMITS } from "@/models/entities";
import { CATEGORIES } from "@/models/categories";
import { formatBRL } from "@/models/payment";
import { useAccountViewModel } from "@/viewmodels/useAccountViewModel";
import { useDashboardViewModel } from "@/viewmodels/useDashboardViewModel";
import { AccountSection } from "../components/AccountSection";
import { AnalyticsSection } from "../components/AnalyticsSection";
import { AppearanceEditor } from "../components/AppearanceEditor";
import { AvatarUploader } from "../components/AvatarUploader";
import { Button } from "../components/Button";
import { CampaignsManager } from "../components/CampaignsManager";
import { CreatorCard } from "../components/CreatorCard";
import { ExclusiveContentSection } from "../components/ExclusiveContentSection";
import { GamificationSection } from "../components/GamificationSection";
import { GroupsSection } from "../components/GroupsSection";
import { IntegrationsSection } from "../components/IntegrationsSection";
import { TextAreaField, TextField } from "../components/Field";
import { GoalsManager } from "../components/GoalsManager";
import { Logo } from "../components/Logo";
import { PaymentLinksEditor } from "../components/PaymentLinksEditor";
import { PhoneFrame } from "../components/PhoneFrame";
import { PixFields } from "../components/PixFields";
import { PlanSection } from "../components/PlanSection";
import { ProLock } from "../components/ProLock";
import { SlugField } from "../components/SlugField";
import { SocialLinksEditor } from "../components/SocialLinksEditor";
import { SubscriptionsManager } from "../components/SubscriptionsManager";
import { SupportsFeed } from "../components/SupportsFeed";
import { ThankYouSection } from "../components/ThankYouSection";
import { WidgetConfigurator } from "../components/WidgetConfigurator";
import { CountUp, Reveal } from "../components/motion";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white/70 p-6 ring-1 ring-black/5 sm:p-7">
      <h2 className="text-lg font-bold">{title}</h2>
      {description && <p className="mt-1 text-sm text-mocha">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

export function DashboardView() {
  const vm = useDashboardViewModel();
  const accountVm = useAccountViewModel();
  const welcome = useSearchParams().get("bemvindo") === "1";
  const { form, errors, user } = vm;

  if (vm.loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle className="size-8 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-28">
      <header className="border-b border-black/5 bg-white/60 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <Button variant="ghost" size="sm" onClick={vm.logout} icon={<LogOut className="size-4" />}>
            Sair
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8">
        {welcome && (
          <div className="mb-6 flex animate-fade-up items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-900 ring-1 ring-emerald-100">
            <PartyPopper className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <div className="text-sm">
              <p className="font-bold">Sua página está no ar!</p>
              <p>Copie o link abaixo e coloque na bio das suas redes.</p>
            </div>
          </div>
        )}

        {user && !user.emailVerified && (
          <div className="mb-6 flex animate-fade-up flex-wrap items-start gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-100">
            <MailWarning className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-bold">Confirme seu e-mail</p>
              <p>Enviamos um link de confirmação para {user.email}. Sem ele, você não consegue recuperar a senha.</p>
              {accountVm.resendFeedback && <p className="mt-1 font-medium text-emerald-700">{accountVm.resendFeedback}</p>}
            </div>
            <Button variant="secondary" size="sm" loading={accountVm.resending} onClick={accountVm.resendVerification}>
              Reenviar e-mail
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-mocha">Olá, {user.name.split(" ")[0]}</p>
            <h1 className="text-3xl font-extrabold tracking-tight">Seu painel</h1>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-soft ring-1 ring-black/5">
            <span className="truncate text-sm font-semibold">{vm.pageUrl.replace(/^https?:\/\//, "")}</span>
            <Button size="sm" variant="secondary" onClick={vm.copyLink} icon={vm.copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}>
              {vm.copied ? "Copiado" : "Copiar"}
            </Button>
            <Button size="sm" href={`/${user.slug}`} icon={<ExternalLink className="size-4" />}>
              Ver
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:max-w-2xl sm:grid-cols-3">
          <Reveal className="rounded-2xl bg-brand-gradient animate-gradient p-5 text-white shadow-glow">
            <Eye className="size-5 text-zest-300" />
            <CountUp value={user.stats.views} className="mt-3 block text-3xl font-extrabold tabular-nums" />
            <p className="text-sm text-white/75">visitas na página</p>
          </Reveal>
          <Reveal delay={0.1} className="rounded-2xl bg-zest-300 p-5">
            <MousePointerClick className="size-5 text-espresso" />
            <CountUp value={user.stats.clicks} className="mt-3 block text-3xl font-extrabold tabular-nums" />
            <p className="text-sm text-espresso/70">cliques em pagar</p>
          </Reveal>
          <Reveal delay={0.2} className="col-span-2 rounded-2xl bg-white p-5 shadow-soft ring-1 ring-black/5 sm:col-span-1">
            <HandCoins className="size-5 text-brand-600" />
            <span className="mt-3 block text-3xl font-extrabold tabular-nums">{formatBRL(user.stats.supports.confirmedAmountCents)}</span>
            <p className="text-sm text-mocha">
              recebidos ({user.stats.supports.confirmedCount} {user.stats.supports.confirmedCount === 1 ? "café" : "cafés"}
              {user.stats.supports.pendingCount > 0 ? ` • ${user.stats.supports.pendingCount} aguardando confirmação` : ""})
              {user.stats.supports.confirmedPspAmountCents > 0
                ? ` • ${formatBRL(user.stats.supports.confirmedPspAmountCents)} via PSP (simulação)`
                : ""}
            </p>
          </Reveal>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <Section title="Analytics" description="De onde vem cada visita e apoio — série por dia, conversão por botão e origem. Só dados reais: sem tráfego, os números são zero.">
              <AnalyticsSection
                analytics={vm.analytics}
                days={vm.analyticsDays}
                loading={vm.analyticsLoading}
                exporting={vm.exportingCsv}
                pro={user.plan === "pro"}
                onDaysChange={vm.loadAnalytics}
                onExport={vm.exportAnalytics}
              />
            </Section>

            <Section title="Plano" description="Free para sempre, sem taxa sobre os apoios. O Pro (R$ 19/mês) libera metas ilimitadas, widget, recorrência, analytics completo, temas e resumo semanal.">
              <PlanSection
                plan={vm.plan}
                busy={vm.planBusy}
                onUpgrade={() => vm.changePlan("pro")}
                onDowngrade={() => vm.changePlan("free")}
                onPspMode={vm.changePspMode}
              />
            </Section>

            <Section title="Café todo mês" description="Planos mensais de assinatura: o apoiador assina sem criar conta e recebe um lembrete todo mês (modo direto, sem cobrança automática) ou uma cobrança simulada (modo PSP). Recorrência é recurso Pro.">
              <SubscriptionsManager
                plan={user.plan}
                tiers={vm.tiers}
                subscriptions={vm.subscriptions}
                charges={vm.charges}
                busyId={vm.subBusyId}
                onCreateTier={vm.createTier}
                onUpdateTier={vm.updateTier}
                onDeleteTier={vm.deleteTier}
                onCancelSubscription={vm.cancelSubscription}
                onPauseSubscription={vm.pauseSubscription}
                onResumeSubscription={vm.resumeSubscription}
                onCreateCharge={vm.createCharge}
                onSimulateCharge={vm.simulateCharge}
              />
            </Section>

            <Section title="Widget do café" description="A xícara pede um café no seu próprio site ou blog — com frases, frequência com limite e prévia ao vivo. O widget tem salvamento próprio, separado do botão “Salvar alterações” lá embaixo.">
              <WidgetConfigurator slug={user.slug} creatorName={user.name} pix={user.pix} plan={user.plan} />
            </Section>

            <Section title="Aparência da página" description="Tema, capa, layout, café do dia e selo. Veja o resultado na prévia ao lado — salve para publicar.">
              {user.plan !== "pro" && <ProLock feature="Temas, capa, layout alternativo e café do dia" />}
              <AppearanceEditor form={form} errors={errors} setField={vm.setField} />
            </Section>

            <Section title="Perfil" description="Como você aparece para seus apoiadores.">
              <AvatarUploader value={form.avatarUrl} name={form.name} onChange={(url) => vm.setField("avatarUrl", url)} />
              <TextField id="name" label="Nome" value={form.name} maxLength={LIMITS.name} onChange={(e) => vm.setField("name", e.target.value)} error={errors.name} />
              <TextField id="area" label="O que você faz" value={form.area} maxLength={LIMITS.area} showCount onChange={(e) => vm.setField("area", e.target.value)} error={errors.area} />
              <TextAreaField id="bio" label="Sua mensagem" value={form.bio} maxLength={LIMITS.bio} onChange={(e) => vm.setField("bio", e.target.value)} error={errors.bio} />
              <div className="space-y-1.5">
                <label htmlFor="category" className="text-sm font-semibold text-espresso">
                  Categoria no Explorar
                </label>
                <select
                  id="category"
                  value={form.category ?? ""}
                  onChange={(e) => vm.setField("category", e.target.value || null)}
                  className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
                >
                  <option value="">Sem categoria</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-mocha/70">É assim que as pessoas te encontram no /explorar.</p>
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={form.discoverable} onChange={(e) => vm.setField("discoverable", e.target.checked)} className="mt-0.5 size-4 accent-brand-500" />
                <span>
                  Aparecer no Explorar
                  <span className="block text-xs text-mocha/70">Só aparecem criadores com Pix configurado. Desligar tira você da vitrine — sua página continua no ar.</span>
                </span>
              </label>
            </Section>

            <Section title="Pix direto" description="Seu QR Code na página: o apoiador paga com o app do banco e o Pix cai direto na sua conta. Sem taxa da plataforma, sem intermediário.">
              <PixFields
                values={{ pixKey: form.pixKey, pixKeyType: form.pixKeyType, pixName: form.pixName, pixCity: form.pixCity }}
                errors={errors}
                onChange={(field, value) => vm.setField(field, value)}
              />
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={form.showSupports} onChange={(e) => vm.setField("showSupports", e.target.checked)} className="mt-0.5 size-4 accent-brand-500" />
                <span>
                  Mostrar o mural “Últimos cafés” na minha página pública
                  <span className="block text-xs text-mocha/70">Só aparecem apoios confirmados e com consentimento do apoiador.</span>
                </span>
              </label>
            </Section>

            <Section title="Apoios recebidos" description="Quem pagou e avisou. Confirme quando o Pix cair na sua conta — só apoios confirmados contam como recebidos.">
              <SupportsFeed supports={vm.supports} decidingId={vm.decidingId} creatorName={user.name} slug={user.slug} onDecide={vm.decideSupport} onThank={vm.thankSupport} onToggleVisibility={vm.toggleSupportVisibility} />
            </Section>

            <Section title="Agradecimento automático" description="Quando ligado, cada apoio confirmado já nasce agradecido com a sua mensagem — e você pode compartilhar o cartão do apoio no WhatsApp ou Instagram.">
              <ThankYouSection settings={vm.thankSettings} busy={vm.thankBusy} onSave={vm.saveThankSettings} />
            </Section>

            <Section title="Conteúdo exclusivo" description="Links liberados por token após apoio confirmado — sem login do apoiador, com expiração e limite de usos. Recurso Pro.">
              {user.plan !== "pro" && <ProLock feature="Conteúdo exclusivo para apoiadores" />}
              <ExclusiveContentSection
                plan={user.plan}
                contents={vm.exclusiveContents}
                confirmedSupports={vm.supports.filter((s) => s.status === "confirmed")}
                onCreate={vm.createExclusiveContent}
                onDelete={vm.deleteExclusiveContent}
                onAttach={vm.attachExclusiveContent}
              />
            </Section>

            <Section title="Apoiadores em destaque" description="Selos automáticos, ranking e sequência de meses com café. O ranking público só mostra quem consentiu aparecer — aqui você vê todos.">
              <GamificationSection ranking={vm.gamification} />
            </Section>

            <Section title="Metas" description="Dê um motivo para apoiarem agora: a barra de progresso aparece na sua página pública e a meta é concluída sozinha quando bate o alvo.">
              <GoalsManager goals={vm.goals} plan={user.plan} busyId={vm.goalBusyId} onCreate={vm.createGoal} onUpdate={vm.updateGoal} onDelete={vm.deleteGoal} />
            </Section>

            <Section title="Campanhas e eventos" description="Vaquinha com prazo e meta coletiva — a página pública da campanha tem barra de progresso e contagem regressiva, e o resultado aparece quando o prazo acaba.">
              <CampaignsManager campaigns={vm.campaigns} busyId={vm.campaignBusyId} onCreate={vm.createCampaign} onDelete={vm.deleteCampaign} />
            </Section>

            <Section title="Integrações" description="Webhook para o seu servidor e alerta de apoios para a live (OBS/Streamlabs).">
              <IntegrationsSection slug={user.slug} webhooks={vm.webhooks} onCreate={vm.createWebhook} onToggle={vm.toggleWebhook} onDelete={vm.deleteWebhook} />
            </Section>

            <Section title="Equipes e coletivos" description="Uma página só para o grupo: crie, convide outros criadores e as metas de todo mundo somam juntas.">
              <GroupsSection groups={vm.groups} onCreate={vm.createGroup} onInvite={vm.inviteToGroup} onAccept={vm.acceptGroupInvite} onLeave={vm.leaveGroup} onDelete={vm.deleteGroup} />
            </Section>

            <Section title="Notificações" description="E-mails que você recebe quando algo acontece na sua página.">
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={form.weeklySummary} onChange={(e) => vm.setField("weeklySummary", e.target.checked)} className="mt-0.5 size-4 accent-brand-500" />
                <span>
                  Receber resumo semanal por e-mail
                  <span className="block text-xs text-mocha/70">Toda semana: cafés confirmados, apoios aguardando e visitas. Você também recebe e-mail quando um apoio é confirmado e quando uma meta é batida.</span>
                </span>
              </label>
            </Section>

            <Section title="Pagamentos" description="Até 3 botões. Os cliques de cada botão são contados abaixo.">
              <SlugField value={form.slug} onChange={vm.setSlug} status={vm.slugCheck.status} message={vm.slugCheck.message} error={errors.slug} />
              {user.paymentLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {user.paymentLinks.map((l) => (
                    <span key={l.id} className="rounded-full bg-latte/70 px-3 py-1 text-xs font-medium text-mocha">
                      {l.label}: <strong className="text-espresso">{l.clicks ?? 0} cliques</strong>
                    </span>
                  ))}
                </div>
              )}
              <PaymentLinksEditor links={form.paymentLinks} errors={errors} onUpdate={vm.updateLink} onAdd={vm.addLink} onRemove={vm.removeLink} />
            </Section>

            <Section title="Redes sociais">
              <SocialLinksEditor socials={form.socials} errors={errors} onChange={vm.setSocial} defaultOpen />
            </Section>

            <Section title="Conta e segurança" description="Senha, seus dados e exclusão da conta.">
              <AccountSection vm={accountVm} />
            </Section>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-8">
              <p className="mb-3 text-center text-xs font-bold uppercase tracking-widest text-mocha/60">Prévia</p>
              <PhoneFrame url={`paguemeucafezinho.com/${form.slug}`}>
                <CreatorCard creator={vm.preview} preview />
              </PhoneFrame>
            </div>
          </aside>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-4 px-5 py-3">
          {vm.feedback && (
            <p className={`text-sm font-medium ${vm.feedback.type === "success" ? "text-emerald-700" : "text-red-600"}`}>{vm.feedback.message}</p>
          )}
          <Button onClick={vm.save} loading={vm.saving} icon={<Save className="size-4" />}>
            Salvar alterações
          </Button>
        </div>
      </div>
    </div>
  );
}
