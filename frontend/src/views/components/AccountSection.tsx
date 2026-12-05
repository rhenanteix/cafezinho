"use client";

import { Download, KeyRound, ShieldAlert, Trash2 } from "lucide-react";
import type { AccountViewModel } from "@/viewmodels/useAccountViewModel";
import { Button } from "./Button";
import { TextField } from "./Field";

export function AccountSection({ vm }: { vm: AccountViewModel }) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <KeyRound className="size-4 text-mocha" /> Trocar senha
        </h3>
        <div className="mt-3 space-y-3">
          <TextField id="currentPassword" label="Senha atual" type="password" autoComplete="current-password" value={vm.currentPassword} onChange={(e) => vm.setCurrentPassword(e.target.value)} />
          <TextField id="newPassword" label="Nova senha (mín. 8 caracteres)" type="password" autoComplete="new-password" value={vm.newPassword} onChange={(e) => vm.setNewPassword(e.target.value)} />
          <TextField id="confirmPassword" label="Confirmar nova senha" type="password" autoComplete="new-password" value={vm.confirmPassword} onChange={(e) => vm.setConfirmPassword(e.target.value)} />
          {vm.changeFeedback && (
            <p className={`text-sm font-medium ${vm.changeFeedback.type === "success" ? "text-emerald-700" : "text-red-600"}`}>{vm.changeFeedback.message}</p>
          )}
          <Button variant="secondary" size="sm" loading={vm.changing} onClick={vm.changePassword}>
            Trocar senha
          </Button>
          <p className="text-xs text-mocha">Trocar a senha encerra todas as outras sessões.</p>
        </div>
      </div>

      <div className="border-t border-black/5 pt-5">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <Download className="size-4 text-mocha" /> Seus dados (LGPD)
        </h3>
        <p className="mt-1 text-sm text-mocha">Baixe tudo que guardamos sobre a sua conta: perfil, links, visitas e cliques.</p>
        <Button variant="secondary" size="sm" loading={vm.exporting} onClick={vm.exportData} className="mt-3">
          Baixar meus dados (JSON)
        </Button>
      </div>

      <div className="border-t border-black/5 pt-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-red-700">
          <ShieldAlert className="size-4" /> Excluir conta
        </h3>
        <p className="mt-1 text-sm text-mocha">
          Sua página, seus links e seus dados são apagados e anonimizados. Não dá para desfazer.
        </p>
        {!vm.confirmingDelete ? (
          <Button variant="ghost" size="sm" onClick={() => vm.setConfirmingDelete(true)} icon={<Trash2 className="size-4" />} className="mt-3 !text-red-700">
            Excluir minha conta
          </Button>
        ) : (
          <div className="mt-3 space-y-3 rounded-2xl bg-red-50 p-4 ring-1 ring-red-100">
            <TextField id="deletePassword" label="Confirme com sua senha" type="password" autoComplete="current-password" value={vm.deletePassword} onChange={(e) => vm.setDeletePassword(e.target.value)} />
            {vm.deleteError && <p className="text-sm font-medium text-red-600">{vm.deleteError}</p>}
            <div className="flex gap-2">
              <Button variant="dark" size="sm" loading={vm.deleting} onClick={vm.deleteAccount}>
                Excluir para sempre
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  vm.setConfirmingDelete(false);
                  vm.setDeletePassword("");
                }}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
