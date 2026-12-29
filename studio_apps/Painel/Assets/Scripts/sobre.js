exports.start = function (ctx) {
    var info = System.getInfo();
    ctx.st.ajuda = "Este painel controla brilho, brilho automático e volume. Use Voltar para retornar aos controles." +
        (info.navigationBarHeight ? (info.appHeight === info.screenH ?
            " Deslize da borda inferior para mostrar a barra." :
            " Início e Recentes ficam na barra inferior.") : "");
};

// Controlador da tela "Sobre": so o botao de voltar (a pilha de telas e do
// runtime; ctx.back() desempilha).
exports.event = function (name, value, ctx) {
    if (name === 'voltar') ctx.back();
};
