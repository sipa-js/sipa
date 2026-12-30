class HomeOverviewPage extends SipaBasicView {
    static onInit() {
        HomeOverviewPage._active_modal = null;
    }

    static onDestroy() {
        HomeOverviewPage._active_modal = null;
    }

    static onHide() {
        // called when leaving overview tab or hiding home page
    }

    static onShow() {
        // called when overview tab becomes visible
    }

    static async openDemoModal() {
        const modal = document.createElement('ion-modal');
        modal.innerHTML = `
            <ion-header>
                <ion-toolbar>
                    <ion-title>Demo Modal</ion-title>
                    <ion-buttons slot="end">
                        <ion-button onclick="HomeOverviewPage.closeDemoModal()">Close</ion-button>
                    </ion-buttons>
                </ion-toolbar>
            </ion-header>
            <ion-content class="ion-padding">
                <p>
                    Press the <strong>Android Back button</strong> (or Browser Back) while this modal is open:
                    it closes this modal first without leaving the current page.
                </p>
                <ion-button expand="block" onclick="HomeOverviewPage.closeDemoModal()">Close Modal</ion-button>
            </ion-content>
        `;
        HomeOverviewPage._active_modal = modal;
        modal.addEventListener('ionModalDidDismiss', () => {
            if (HomeOverviewPage._active_modal === modal) {
                HomeOverviewPage._active_modal = null;
            }
            modal.remove();
        });
        document.body.appendChild(modal);
        await modal.present();
    }

    static async closeDemoModal() {
        if (HomeOverviewPage._active_modal) {
            await HomeOverviewPage._active_modal.dismiss();
        }
    }

    static async openDemoAlert() {
        const alert_el = document.createElement('ion-alert');
        alert_el.header = 'Demo Alert';
        alert_el.subHeader = 'Android Back Button Demo';
        alert_el.message = 'Pressing Back dismisses this alert before navigating backward.';
        alert_el.buttons = ['OK'];
        alert_el.addEventListener('ionAlertDidDismiss', () => {
            alert_el.remove();
        });
        document.body.appendChild(alert_el);
        await alert_el.present();
    }
}

HomeOverviewPage._active_modal = null;
