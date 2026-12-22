# Pull requests e limpeza após o merge

Antes de concluir qualquer tarefa que altere arquivos do repositório, a sessão responsável deve abrir um PR para `main` sem aguardar um novo pedido. Se já houver um PR aberto para a mesma tarefa, atualize-o. Tarefas sem alterações no repositório dispensam PR.

## Abrir um PR

1. Confira `git status -sb` e `git worktree list`. Atualize as referências com `git fetch origin --prune`. Para trabalho novo, crie uma branch descritiva a partir de `origin/main`.
2. Inclua apenas as mudanças do objetivo do PR. Para cada erro corrigido, adicione um teste de regressão que reproduza o problema.
3. Execute `npm run typecheck`, `npm test` e `npm run build`. Para mudanças visuais, confira a interface em desktop e celular. Indique quando usar emulação.
4. Faça o commit das alterações da tarefa. Revise `git diff origin/main...HEAD` e `git diff --check origin/main...HEAD`. Publique a branch com `git push -u origin HEAD` e abra ou atualize o PR.
5. Confira a descrição publicada e acompanhe os checks. Informe o link e o resultado. Aguarde autorização para fazer o merge.

## Escrever a descrição

Escreva em português. Use um título curto que diga o que mudou. Abra com o problema observado e seu impacto. Compare o mesmo cenário na versão anterior e na nova, com valores ou comportamentos verificáveis. Para uma mudança simples, bastam duas frases. Para várias, use até três exemplos representativos.

| Caso | Antes | Depois |
| --- | --- | --- |
| Entrada ou ação | Resultado anterior | Resultado após a mudança |

Em **Como conferir**, descreva a ação e o resultado esperado. Resuma os testes executados e as limitações relevantes. Para mudanças de PK/PD, identifique a referência científica que fundamenta a mudança e preserve o caráter educacional do simulador.

## Após o merge

1. Confirme no GitHub que o PR foi integrado. Identifique a branch de origem, o SHA da ponta aprovada e o SHA do merge. Acompanhe o workflow da `main` até confirmar o resultado dos testes e do deploy no GitHub Pages.
2. Execute `git fetch origin --prune`, `git status -sb` e `git worktree list`. Preserve alterações locais e outros worktrees. No worktree limpo da `main`, execute `git merge --ff-only origin/main`. Se necessário, use `git switch main` antes. Em caso de divergência, informe o bloqueio e preserve os commits.
3. Remova somente a branch do PR. Confirme que a ponta ainda corresponde ao SHA aprovado e que está integrada em `origin/main`. Se a branch remota ainda existir, use `git push --force-with-lease=refs/heads/<branch>:<sha-aprovado> origin --delete <branch>`. Para a local, use `git branch -d <branch>` se estiver livre. Se houver commits novos, outro worktree ativo ou integração incerta após squash ou rebase, preserve a branch e informe o motivo.
4. Rode `git fetch origin --prune`, `git branch -avv` e `git status -sb`. Confirme a sincronização da `main` e informe o resultado do deploy, as branches removidas e eventuais pendências.
