import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = BistroScene.self
        return configuration
    }
}

final class BistroScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var controller: GameController?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let game = GameController()
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = game
        self.controller = game
        self.window = window
        window.makeKeyAndVisible()
    }
}
